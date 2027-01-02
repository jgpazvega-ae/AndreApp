import Foundation

struct LyricLine: Equatable {
    let time: TimeInterval
    let text: String
}

/// Letras sincronizadas en formato LRC: `[mm:ss.cc] texto`.
enum LRC {
    static func parse(_ source: String) -> [LyricLine] {
        var lines: [LyricLine] = []
        for raw in source.split(whereSeparator: \.isNewline) {
            var rest = Substring(raw)
            var times: [TimeInterval] = []
            // Una línea repetida puede traer varias marcas de tiempo seguidas.
            while rest.hasPrefix("["), let close = rest.firstIndex(of: "]") {
                let parts = rest[rest.index(after: rest.startIndex)..<close].split(separator: ":")
                guard parts.count == 2, let minutes = Double(parts[0]), let seconds = Double(parts[1]) else { break }
                times.append(minutes * 60 + seconds)
                rest = rest[rest.index(after: close)...]
            }
            let text = rest.trimmingCharacters(in: .whitespaces)
            lines += times.map { LyricLine(time: $0, text: text.isEmpty ? "♪" : text) }
        }
        return lines.sorted { $0.time < $1.time }
    }

    /// De varias versiones de una canción, la de duración más parecida. Otra versión (en vivo, remix) quedaría
    /// desfasada, así que más de 3 segundos de diferencia no sirve. Sin duración conocida, la primera.
    static func closest(_ durations: [TimeInterval], to duration: TimeInterval) -> Int? {
        guard duration > 0 else { return durations.isEmpty ? nil : 0 }
        let best = durations.indices.min { abs(durations[$0] - duration) < abs(durations[$1] - duration) }
        return best.flatMap { abs(durations[$0] - duration) <= 3 ? $0 : nil }
    }

    /// Índice de la línea que se está cantando, o `nil` antes de la primera.
    static func index(at time: TimeInterval, in lines: [LyricLine]) -> Int? {
        lines.lastIndex { $0.time <= time }
    }
}
