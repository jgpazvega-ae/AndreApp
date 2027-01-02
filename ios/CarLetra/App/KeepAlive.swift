import AVFoundation

/// Reproduce silencio mezclado con la música para que iOS no suspenda la app mientras se maneja.
final class KeepAlive {
    private let engine = AVAudioEngine()
    private let node = AVAudioPlayerNode()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!

    init() {
        engine.attach(node)
        engine.connect(node, to: engine.mainMixerNode, format: format)
    }

    /// Se llama en cada latido: tras una llamada o al conectar CarPlay el motor se detiene y hay que reanudarlo.
    func ensureRunning() {
        guard !engine.isRunning || !node.isPlaying else { return }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, options: .mixWithOthers)
            try session.setActive(true)
            node.stop()
            if !engine.isRunning { try engine.start() }
            let silence = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 44_100)!
            silence.frameLength = silence.frameCapacity
            node.scheduleBuffer(silence, at: nil, options: .loops)
            node.play()
        } catch {
            // Durante una llamada no se puede activar; el siguiente latido lo reintenta.
        }
    }

    func stop() {
        node.stop()
        engine.stop()
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
