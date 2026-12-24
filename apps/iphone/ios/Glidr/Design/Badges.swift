import SwiftUI

struct Badge: Identifiable {
  let name, how, symbol: String
  let fill, on: Color
  let count, target: Int

  var id: String { name }
  var isEarned: Bool { count >= target }
  var progress: String { isEarned ? "Done." : "\(count) of \(target) so far." }
}

extension SurferPage {
  var badges: [Badge] {
    [
      Badge(name: "Kook's Getting Started", how: "Rate your first board.", symbol: "star.fill", fill: .surfRed, on: .white, count: rack.count, target: 1),
      Badge(name: "Wannabe Corelord", how: "Rate 10 boards.", symbol: "crown.fill", fill: .surfYellow, on: .ink, count: rack.count, target: 10),
      Badge(name: "Wordsmith", how: "Write 100 words about one board.", symbol: "pencil", fill: .surfBlue, on: .white, count: longest, target: 100),
      Badge(name: "Serial Enabler", how: "Get 50 upvotes on your opinions.", symbol: "megaphone.fill", fill: .ink, on: .paper, count: upvotes, target: 50),
    ]
  }
}

struct Badges: View {
  let badges: [Badge]
  @State private var shown: String?

  var body: some View {
    HStack(alignment: .top, spacing: 8) {
      ForEach(badges) { badge in
        Button { shown = badge.id } label: { sticker(badge) }
          .buttonStyle(.plain)
          .accessibilityLabel("\(badge.name). \(badge.how) \(badge.progress)")
          .accessibilityIdentifier("badge-\(badge.name)")
          .popover(isPresented: Binding { shown == badge.id } set: { if !$0 { shown = nil } }) { detail(badge) }
      }
      ForEach(badges.count..<4, id: \.self) { _ in Color.clear.frame(height: 1).frame(maxWidth: .infinity) }
    }
    .sensoryFeedback(.selection, trigger: shown) { $1 != nil }
  }

  private func sticker(_ badge: Badge) -> some View {
    VStack(spacing: 8) {
      Image(systemName: badge.symbol)
        .font(.system(size: 26, weight: .bold))
        .foregroundStyle(badge.isEarned ? badge.on : .line)
        .frame(width: 64, height: 64)
        .background(badge.isEarned ? badge.fill : .well, in: .circle)
        .overlay {
          if !badge.isEarned {
            Circle().strokeBorder(Color.line, lineWidth: 2.5)
            Circle().inset(by: 1.25).trim(from: 0, to: Double(badge.count) / Double(badge.target)).stroke(Color.mid, lineWidth: 2.5).rotationEffect(.degrees(-90))
          }
        }
      Text(badge.name)
        .font(.custom("DMSans-Medium", size: 13)).lineLimit(3).multilineTextAlignment(.center)
        .foregroundStyle(badge.isEarned ? Color.ink : .mid)
    }
    .frame(maxWidth: .infinity)
    .contentShape(.rect)
  }

  private func detail(_ badge: Badge) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(badge.name).font(.copyBold)
      Text(badge.how).font(.copy)
      Text(badge.progress).font(.small).foregroundStyle(Color.mid)
    }
    .foregroundStyle(Color.ink)
    .padding(20)
    .presentationCompactAdaptation(.popover)
    .presentationBackground(Color.blank)
  }
}
