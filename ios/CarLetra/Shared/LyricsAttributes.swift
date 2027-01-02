import ActivityKit

/// Lo que la app le manda a la tarjeta de CarPlay y de la pantalla bloqueada.
struct LyricsAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var title: String
        var artist: String
        var line: String
        var next: String
    }
}
