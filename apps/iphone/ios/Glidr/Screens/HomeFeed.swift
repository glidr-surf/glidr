import SwiftUI

struct HomeFeed: View {
  let home: HomePage
  let shuffle: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      if let highlight = home.highlight {
        NavigationLink(value: Page.board(highlight.board.id)) { Poster(highlight: highlight) }
          .buttonStyle(Opens(page: .board(highlight.board.id))).accessibilityIdentifier("highlight").padding(.top, 16)
      }
      if !home.picks.isEmpty {
        HStack {
          title("Ridden any of these?")
          Spacer()
          Button("Show me others", action: shuffle).buttonStyle(.link).font(.small).accessibilityIdentifier("shuffle")
        }
        .padding(.top, 28).padding(.bottom, 16)
        Rack(slots: home.picks.map { .init(board: $0) })
      }
      if !home.latest.isEmpty {
        title("Latest from the lineup").padding(.top, 28).padding(.bottom, 16)
        ForEach(home.latest) { LatestCard(slot: $0) }
      }
    }
    .foregroundStyle(Color.ink)
  }

  private func title(_ text: String) -> some View { Heading(text) }
}

private struct Poster: View {
  let highlight: HomePage.Highlight

  var body: some View {
    let board = highlight.board
    HStack(spacing: 16) {
      VStack(alignment: .leading, spacing: 12) {
        if let text = highlight.best?.text {
          Text(text).font(.largeMedium).lineLimit(8)
          Spacer(minLength: 8)
          Headline(board.name, size: .l)
        } else {
          Spacer(minLength: 0)
          Headline(board.name.replacing(" ", with: "\n"))
        }
        Text(said).font(.small)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      BoardPicture(board, height: 320, lift: .poster)
    }
    .padding(20)
    .frame(minHeight: 380)
    .foregroundStyle(board.ink.text)
    .background(board.ink.color)
    .contentShape(.rect)
    .accessibilityElement(children: .combine)
  }

  private var said: String {
    if let best = highlight.best {
      return [best.username, describeSize(height: best.height, weight: best.weight)].filter { !$0.isEmpty }.joined(separator: ", ")
    }
    guard let rating = highlight.board.avgRating else { return "By \(highlight.board.shaper). Nobody's owned up to riding this yet." }
    return "By \(highlight.board.shaper). \(rating.oneDecimal) out of 5 from \(plural(highlight.board.opinionCount, "opinion"))."
  }
}

private struct LatestCard: View {
  let slot: SurferPage.Slot

  var body: some View {
    let (board, opinion) = (slot.board, slot.opinion)
    HStack(alignment: .top, spacing: 16) {
      NavigationLink(value: Page.board(board.id)) { BoardPicture(board, photo: opinion.photo?.url, height: 120).frame(width: 56) }
      VStack(alignment: .leading, spacing: 4) {
        HStack(spacing: 8) {
          NavigationLink(value: Page.surfer(opinion.userId)) { Text(opinion.username).font(.copyBold) }
          Text(describeSize(height: opinion.height, weight: opinion.weight)).font(.small).foregroundStyle(Color.mid)
        }
        NavigationLink(value: Page.board(board.id)) { Text(board.name.uppercased()).font(.display(.m)).multilineTextAlignment(.leading) }
        Stars(rating: Double(opinion.rating), size: .s)
        if let text = opinion.text { Text(text).font(.copy).lineSpacing(4).lineLimit(5).padding(.top, 4) }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .buttonStyle(.plain)
    .padding(.vertical, 20)
    .overlay(alignment: .top) { Rule() }
    .accessibilityIdentifier("latest-\(opinion.id)")
  }
}
