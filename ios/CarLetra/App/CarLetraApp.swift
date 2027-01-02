import AppIntents
import SwiftUI

@main
struct CarLetraApp: App {
    var body: some Scene {
        WindowGroup { ContentView() }
    }
}

/// Para la automatización de Atajos "Al conectar CarPlay".
struct StartLyricsIntent: AppIntent {
    static let title: LocalizedStringResource = "Iniciar letra"
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        await Player.shared.start()
        return .result()
    }
}

/// Para la automatización "Al desconectar CarPlay".
struct StopLyricsIntent: AppIntent {
    static let title: LocalizedStringResource = "Detener letra"

    @MainActor
    func perform() async throws -> some IntentResult {
        Player.shared.stop()
        return .result()
    }
}

struct CarLetraShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: StartLyricsIntent(),
            phrases: ["Iniciar \(.applicationName)"],
            shortTitle: "Iniciar letra",
            systemImageName: "music.note"
        )
        AppShortcut(
            intent: StopLyricsIntent(),
            phrases: ["Detener \(.applicationName)"],
            shortTitle: "Detener letra",
            systemImageName: "stop.circle"
        )
    }
}

struct ContentView: View {
    @State private var player = Player.shared
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        VStack(spacing: 24) {
            VStack(spacing: 4) {
                Text(player.state.title).font(.headline)
                Text(player.state.artist).font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            Text(player.running ? player.state.line : "Letra en el auto")
                .font(.largeTitle.bold())
            Text(player.state.next).font(.title3).foregroundStyle(.secondary)
            Spacer()
            if let problem = player.problem {
                Text(problem).foregroundStyle(.red)
            }
            VStack {
                Text("Adelantar letra: \(player.advance, specifier: "%.1f") s")
                Slider(value: $player.advance, in: -3...3, step: 0.1)
            }
            Button(player.running ? "Detener" : "Iniciar") {
                if player.running { player.stop() } else { Task { await player.start() } }
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
        }
        .multilineTextAlignment(.center)
        .padding()
        .preferredColorScheme(.dark)
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await player.resume() } }
        }
    }
}
