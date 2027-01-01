import ActivityKit
import SwiftUI
import WidgetKit

@main
struct CarLetraWidgets: WidgetBundle {
    var body: some Widget { LyricsLiveActivity() }
}

struct LyricsLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LyricsAttributes.self) { context in
            LyricsCard(state: context.state)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) { LyricsCard(state: context.state) }
            } compactLeading: {
                Image(systemName: "music.note")
            } compactTrailing: {
                Text(context.state.line).lineLimit(1).frame(maxWidth: 80)
            } minimal: {
                Image(systemName: "music.note")
            }
        }
        // La familia "small" es la que usa el Dashboard de CarPlay.
        .supplementalActivityFamilies([.small])
    }
}

struct LyricsCard: View {
    @Environment(\.activityFamily) private var family
    let state: LyricsAttributes.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            if family == .medium {
                Text("\(state.title) · \(state.artist)").font(.caption).foregroundStyle(.secondary).lineLimit(1)
            }
            Text(state.line)
                .font(family == .small ? .headline : .title3.bold())
                .lineLimit(2)
                .minimumScaleFactor(0.7)
            Text(state.next).font(.footnote).foregroundStyle(.secondary).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
    }
}
