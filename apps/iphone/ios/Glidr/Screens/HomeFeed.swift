import SwiftUI

struct HomeFeed: View {
  let home: HomePage
  let shuffle: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      if let first = home.highlights.first { Carousel(highlights: home.highlights).id(first.board.id) }
      if !home.picks.isEmpty {
        Section(title: "Ridden any of these?") {
          Button("Show others", action: shuffle).buttonStyle(.link).accessibilityIdentifier("shuffle")
        } content: {
          Rail(boards: home.picks)
        }
      }
      if !home.latest.isEmpty {
        Section("Latest from the lineup") { VStack(spacing: 12) { ForEach(home.latest) { LatestCard(ridden: $0) } } }
      }
    }
    .foregroundStyle(Color.ink)
  }
}

private struct LatestCard: View {
  let ridden: SurferPage.Ridden

  var body: some View {
    let (board, opinion) = (ridden.board, ridden.opinion)
    HStack(alignment: .top, spacing: 16) {
      NavigationLink(value: Page.board(board.id)) { BoardPicture(board, photo: opinion.photo?.url, height: 128).frame(width: 56) }
        .buttonStyle(Opens(page: .board(board.id))).accessibilityLabel(board.name)
      VStack(alignment: .leading, spacing: 4) {
        NavigationLink(value: Page.board(board.id)) { Text(board.name).font(.copyStrong) }.buttonStyle(Opens(page: .board(board.id)))
        Stars(rating: Double(opinion.rating), size: .xs)
        if let text = opinion.text { Text(text).font(.copy).lineSpacing(2).lineLimit(5).padding(.top, 8) }
        NavigationLink(value: Page.surfer(opinion.userId)) {
          Text([opinion.username, describeSize(height: opinion.height, weight: opinion.weight)].filter { !$0.isEmpty }.joined(separator: ", ")).font(.small).foregroundStyle(Color.mid)
        }
        .buttonStyle(Opens(page: .surfer(opinion.userId))).padding(.top, 8)
        if !opinion.isMine { SafetyMenu(kind: .board, id: opinion.id, authorId: opinion.userId, username: opinion.username) }
      }
      .multilineTextAlignment(.leading)
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .card()
    .accessibilityIdentifier("latest-\(opinion.id)")
  }
}
