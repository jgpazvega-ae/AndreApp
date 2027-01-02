import ActivityKit
import MediaPlayer
import Observation

/// Sigue la canción de Apple Music y mantiene al día la letra en pantalla y en CarPlay.
@MainActor @Observable
final class Player {
    static let shared = Player()

    private(set) var running = false
    private(set) var state = LyricsAttributes.ContentState(title: "", artist: "", line: "", next: "")
    private(set) var problem: String?

    /// Segundos que se adelanta la letra, para compensar el retraso del audio por Bluetooth.
    var advance: Double = UserDefaults.standard.double(forKey: "advance") {
        didSet { UserDefaults.standard.set(advance, forKey: "advance") }
    }

    @ObservationIgnored private let music = MPMusicPlayerController.systemMusicPlayer
    @ObservationIgnored private let keepAlive = KeepAlive()
    @ObservationIgnored private var timer: Timer?
    @ObservationIgnored private var activity: Activity<LyricsAttributes>?
    @ObservationIgnored private var lastUpdate: Task<Void, Never>?
    @ObservationIgnored private var song: Song?
    @ObservationIgnored private var lines: [LyricLine] = []
    @ObservationIgnored private var cache: [Song: [LyricLine]] = [:]
    @ObservationIgnored private var message = ""
    @ObservationIgnored private var search: Task<Void, Never>?
    @ObservationIgnored private var showing = false
    @ObservationIgnored private var lastPlayed = Date()

    /// Sin música por este tiempo se detiene sola, para no gastar batería después de bajar del auto.
    private static let idleLimit: TimeInterval = 30 * 60

    func start() async {
        let status = await withCheckedContinuation { continuation in
            MPMediaLibrary.requestAuthorization { continuation.resume(returning: $0) }
        }
        guard status == .authorized else {
            problem = "Activa el acceso a Apple Music en Ajustes → Letra."
            return
        }
        lastPlayed = Date()
        if !running {
            running = true
            music.beginGeneratingPlaybackNotifications()
            let timer = Timer(timeInterval: 0.3, repeats: true) { [weak self] _ in
                MainActor.assumeIsolated { self?.tick() }
            }
            RunLoop.main.add(timer, forMode: .common)
            self.timer = timer
        }
        await showActivity()
        tick()
    }

    /// Al volver a la app: la tarjeta pudo haberse cerrado (la quitó el usuario o iOS tras varias horas).
    func resume() async {
        if running { await showActivity() }
    }

    func stop() {
        running = false
        timer?.invalidate()
        timer = nil
        search?.cancel()
        song = nil
        music.endGeneratingPlaybackNotifications()
        keepAlive.stop()
        let ending = activity
        activity = nil
        Task { await ending?.end(nil, dismissalPolicy: .immediate) }
    }

    /// Crea la tarjeta. iOS solo lo permite con la app abierta en primer plano.
    private func showActivity() async {
        // El botón y el atajo pueden llamar a la vez: sin esto quedarían dos tarjetas.
        if showing || activity?.activityState == .active { return }
        showing = true
        defer { showing = false }
        for old in Activity<LyricsAttributes>.activities {
            await old.end(nil, dismissalPolicy: .immediate)
        }
        do {
            activity = try Activity.request(attributes: LyricsAttributes(), content: .init(state: state, staleDate: nil))
            problem = nil
        } catch {
            problem = "No se pudo crear la tarjeta. Revisa Ajustes → Letra → Actividades en vivo."
        }
    }

    private func tick() {
        if music.playbackState == .playing {
            lastPlayed = Date()
        } else if Date().timeIntervalSince(lastPlayed) > Self.idleLimit {
            stop()
            return
        }
        keepAlive.ensureRunning()
        let item = music.nowPlayingItem
        let current = item.flatMap { item in
            item.title.map {
                Song(title: $0, artist: item.artist ?? "", album: item.albumTitle ?? "", duration: item.playbackDuration)
            }
        }
        if current != song { change(to: current) }

        var line = message
        var next = ""
        if !lines.isEmpty {
            let time = music.currentPlaybackTime
            let index = time.isFinite ? LRC.index(at: time + advance, in: lines) : nil
            line = index.map { lines[$0].text } ?? "♪"
            let following = index.map { $0 + 1 } ?? 0
            next = following < lines.count ? lines[following].text : ""
        }
        publish(.init(title: song?.title ?? "", artist: song?.artist ?? "", line: line, next: next))
    }

    private func change(to new: Song?) {
        song = new
        search?.cancel()
        lines = []
        guard let new else {
            message = "Pon una canción en Apple Music"
            return
        }
        if let cached = cache[new] {
            show(cached)
            return
        }
        message = "Buscando letra…"
        search = Task { [weak self] in
            while !Task.isCancelled {
                do {
                    let found = try await LyricsService.lines(for: new)
                    guard let self, self.song == new else { return }
                    self.cache[new] = found
                    self.show(found)
                    return
                } catch {
                    guard let self, self.song == new, !Task.isCancelled else { return }
                    self.message = "Sin conexión, reintentando…"
                    try? await Task.sleep(for: .seconds(8))
                }
            }
        }
    }

    private func show(_ found: [LyricLine]) {
        lines = found
        message = found.isEmpty ? "Sin letra para esta canción" : ""
    }

    private func publish(_ new: LyricsAttributes.ContentState) {
        guard new != state else { return }
        state = new
        guard let activity else { return }
        // En cadena, para que una línea vieja nunca llegue después de una nueva.
        let previous = lastUpdate
        lastUpdate = Task {
            await previous?.value
            await activity.update(.init(state: new, staleDate: nil))
        }
    }
}
