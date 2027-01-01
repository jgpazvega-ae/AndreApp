import Foundation

struct Song: Hashable {
    let title: String
    let artist: String
    let album: String
    let duration: TimeInterval
}

/// Única conexión de la app: pide la letra a lrclib.net (sin cuenta ni llave) con título, artista, álbum y duración.
enum LyricsService {
    private struct Entry: Decodable {
        let duration: Double?
        let syncedLyrics: String?
    }

    /// Devuelve `[]` si no hay letra sincronizada; lanza un error si no se pudo preguntar.
    static func lines(for song: Song) async throws -> [LyricLine] {
        let exact: Entry? = try await request("get", [
            "track_name": song.title,
            "artist_name": song.artist,
            "album_name": song.album,
            "duration": String(Int(song.duration.rounded())),
        ])
        if let synced = exact?.syncedLyrics { return LRC.parse(synced) }

        let found: [Entry]? = try await request("search", ["track_name": song.title, "artist_name": song.artist])
        // Otra versión de la canción (en vivo, remix) quedaría desfasada: la duración tiene que coincidir.
        let match = found?.first { entry in
            entry.syncedLyrics != nil && abs((entry.duration ?? 0) - song.duration) <= 3
        }
        return match?.syncedLyrics.map(LRC.parse) ?? []
    }

    private static func request<T: Decodable>(_ path: String, _ query: [String: String]) async throws -> T? {
        var components = URLComponents(string: "https://lrclib.net/api/\(path)")!
        components.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        // URLComponents deja "+" sin codificar y el servidor lo leería como espacio.
        components.percentEncodedQuery = components.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        var request = URLRequest(url: components.url!, timeoutInterval: 10)
        request.setValue("CarLetra/1.0", forHTTPHeaderField: "User-Agent")

        let (data, response) = try await URLSession.shared.data(for: request)
        switch (response as? HTTPURLResponse)?.statusCode {
        case 200: return try JSONDecoder().decode(T.self, from: data)
        case 404: return nil
        default: throw URLError(.badServerResponse)
        }
    }
}
