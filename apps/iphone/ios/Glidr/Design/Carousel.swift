import SwiftUI

struct Carousel: View {
  private static let copies = 200
  private static let gap: CGFloat = 12
  private static let peek: CGFloat = 20

  @Environment(\.accessibilityReduceMotion) private var isStill
  let highlights: [HomePage.Highlight]
  @State private var place: Int?

  private var first: Int { Self.copies / 2 * highlights.count }
  private var shown: Int { (place ?? first) % highlights.count }

  init(highlights: [HomePage.Highlight]) {
    self.highlights = highlights
    _place = State(initialValue: Self.copies / 2 * highlights.count)
  }

  var body: some View {
    VStack(spacing: 12) {
      ScrollView(.horizontal) {
        LazyHStack(spacing: Self.gap) {
          ForEach(0..<Self.copies * highlights.count, id: \.self) { index in
            let highlight = highlights[index % highlights.count]
            NavigationLink(value: Page.board(highlight.board.id)) { Slide(highlight: highlight) }
              .buttonStyle(Opens(page: .board(highlight.board.id)))
              .containerRelativeFrame(.horizontal) { width, _ in width - Self.peek }
              .accessibilityHidden(!(first..<first + highlights.count).contains(index))
              .accessibilityIdentifier(index == first ? "highlight" : "highlight-\(index - first)")
          }
        }
        .scrollTargetLayout()
      }
      .scrollTargetBehavior(.viewAligned(limitBehavior: .alwaysByOne))
      .scrollPosition(id: $place, anchor: .leading)
      .contentMargins(.horizontal, 20, for: .scrollContent)
      .scrollIndicators(.hidden)
      .frame(height: Slide.height)
      .padding(.horizontal, -20)
      .sensoryFeedback(.selection, trigger: shown)
      HStack(spacing: 4) {
        ForEach(highlights.indices, id: \.self) { index in
          Capsule().fill(index == shown ? Color.brand : .line).frame(width: index == shown ? 16 : 6, height: 6)
        }
      }
      .animation(isStill ? nil : .snappy(duration: 0.2), value: shown)
      .accessibilityElement()
      .accessibilityLabel("\(shown + 1) of \(highlights.count)")
    }
  }
}

private struct Slide: View {
  static let height: CGFloat = 392
  let highlight: HomePage.Highlight

  var body: some View {
    let board = highlight.board
    HStack(spacing: 12) {
      VStack(alignment: .leading, spacing: 8) {
        Text(board.shaper).font(.smallStrong).lineLimit(1)
        Spacer(minLength: 0)
        if let text = highlight.best?.text { Text(quoted(text)).font(.copyStrong).lineLimit(7) }
        Name(board.name, size: highlight.best == nil ? .m : .s)
        Text(said).font(.small)
      }
      .multilineTextAlignment(.leading)
      .frame(maxWidth: .infinity, alignment: .leading)
      BoardPicture(board, height: 332, lift: .poster)
    }
    .padding(24)
    .frame(height: Self.height)
    .foregroundStyle(board.ink.text)
    .background(board.ink.color, in: .rect(cornerRadius: .posterRadius))
    .contentShape(.rect(cornerRadius: .posterRadius))
    .accessibilityElement(children: .combine)
  }

  private var said: String {
    if let best = highlight.best {
      return [best.username, describeSize(height: best.height, weight: best.weight)].filter { !$0.isEmpty }.joined(separator: ", ")
    }
    guard let rating = highlight.board.avgRating else { return "No ratings yet" }
    return "\(rating.oneDecimal) out of 5 from \(plural(highlight.board.opinionCount, "opinion"))"
  }
}
