import SwiftUI

struct Badge: Identifiable {
  let name, how: String
  let icon: ImageResource
  let fill, on: Color
  let count, target: Int

  var id: String { name }
  var isEarned: Bool { count >= target }
  var progress: String { isEarned ? "Done." : "\(count) of \(target) so far." }
}

extension SurferPage {
  var badges: [Badge] {
    [
      Badge(name: "Kook's Getting Started", how: "Rate your first board.", icon: .starFull, fill: .posterRed, on: .white, count: quiver.count, target: 1),
      Badge(name: "Wannabe Corelord", how: "Rate 10 boards.", icon: .crownFull, fill: .surfYellow, on: .deep, count: quiver.count, target: 10),
      Badge(name: "Wordsmith", how: "Write 100 words about one board.", icon: .pencilFull, fill: .posterBlue, on: .white, count: longest, target: 100),
      Badge(name: "Serial Enabler", how: "Get 50 upvotes on your opinions.", icon: .megaphoneFull, fill: .ink, on: .paper, count: upvotes, target: 50),
    ]
  }
}

struct Badges: View {
  @Environment(\.accessibilityReduceMotion) private var isStill
  let badges: [Badge]
  @State private var shown: String?

  var body: some View {
    HStack(spacing: 16) {
      HStack(spacing: 4) {
        ForEach(badges) { badge in
          Button { shown = shown == badge.id ? nil : badge.id } label: { medal(badge) }
            .buttonStyle(.plain)
            .accessibilityLabel("\(badge.name). \(badge.how) \(badge.progress)")
            .accessibilityIdentifier("badge-\(badge.name)")
        }
      }
      let detail = badges.first(where: { $0.id == shown }) ?? badges.first(where: { !$0.isEarned }) ?? badges.first
      ZStack(alignment: .leading) {
        ForEach(badges) { badge in
          VStack(alignment: .leading, spacing: 0) {
            Text(badge.name).font(.tinyStrong)
            Text("\(badge.how) \(badge.progress)").font(.tiny).foregroundStyle(Color.mid)
          }
          .fixedSize(horizontal: false, vertical: true)
          .opacity(detail?.id == badge.id ? 1 : 0)
          .accessibilityHidden(detail?.id != badge.id)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .frame(minHeight: 48)
    .padding(.leading, -4)
    .animation(isStill ? nil : .snappy(duration: 0.2), value: shown)
    .sensoryFeedback(.selection, trigger: shown) { $1 != nil }
  }

  private func medal(_ badge: Badge) -> some View {
    Icon(badge.icon, size: .s)
      .foregroundStyle(badge.isEarned ? badge.on : .faint)
      .frame(width: 36, height: 36)
      .background(badge.isEarned ? badge.fill : .well, in: .circle)
      .overlay {
        if !badge.isEarned {
          Circle().inset(by: .onLine / 2).trim(from: 0, to: Double(badge.count) / Double(badge.target)).stroke(Color.ink, lineWidth: .onLine).rotationEffect(.degrees(-90))
        }
      }
      .frame(width: 44, height: 44)
      .contentShape(.rect)
  }
}
