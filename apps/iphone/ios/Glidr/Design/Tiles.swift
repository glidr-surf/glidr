import SwiftUI

struct Slot: Identifiable {
  let board: Board
  var opinion: Opinion?
  var id: String { board.id }
}

struct Tiles: View {
  let slots: [Slot]
  var onEnd: () -> Void = {}

  private let columns = Array(repeating: GridItem(.flexible(), spacing: 8, alignment: .top), count: 3)

  var body: some View {
    LazyVGrid(columns: columns, spacing: 24) {
      ForEach(slots) { slot in
        Tile(slot: slot)
          .accessibilityIdentifier("board-\(slot.id)")
          .onAppear { if slot.id == slots.last?.id { onEnd() } }
      }
    }
  }
}

struct Rail: View {
  let boards: [Board]

  var body: some View {
    ScrollView(.horizontal) {
      LazyHStack(alignment: .top, spacing: 8) {
        ForEach(boards) { Tile(slot: Slot(board: $0)).frame(width: 124).accessibilityIdentifier("pick-\($0.id)") }
      }
    }
    .contentMargins(.horizontal, 20, for: .scrollContent)
    .scrollIndicators(.hidden)
    .padding(.horizontal, -20)
  }
}

private struct Tile: View {
  private static let floor: CGFloat = 12
  let slot: Slot

  var body: some View {
    let board = slot.board
    NavigationLink(value: Page.board(board.id)) {
      VStack(alignment: .leading, spacing: 12) {
        Color.well.aspectRatio(1 / 1.7, contentMode: .fit)
          .overlay {
            GeometryReader { well in
              BoardPicture(board, photo: slot.opinion?.photo?.url, height: (well.size.height - 2 * Self.floor) * share)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                .padding(.bottom, Self.floor)
            }
          }
          .clipShape(.rect(cornerRadius: .cardRadius))
        VStack(alignment: .leading, spacing: 2) {
          Text(board.name).font(.smallStrong).lineLimit(1)
          Text(board.shaper).font(.small).foregroundStyle(Color.mid).lineLimit(2)
          if let opinion = slot.opinion {
            if let construction = opinion.construction { Text(construction).font(.small).foregroundStyle(Color.mid).lineLimit(2) }
            Stars(rating: Double(opinion.rating), size: .xs).padding(.top, 2)
          } else {
            Rated(rating: board.avgRating, count: board.opinionCount)
          }
        }
        .multilineTextAlignment(.leading)
        .padding(.horizontal, 4)
      }
      .foregroundStyle(Color.ink)
      .contentShape(.rect)
      .accessibilityElement(children: .combine)
    }
    .buttonStyle(Opens(page: .board(board.id)))
  }

  private var share: Double {
    let (shortest, longest) = (60.0, 114.0)
    return 0.82 + 0.18 * (min(max(slot.board.drawnLength, shortest), longest) - shortest) / (longest - shortest)
  }
}

struct Rated: View {
  let rating: Double?
  let count: Int

  var body: some View {
    if let rating {
      HStack(spacing: 4) {
        Icon(.starFull, size: .xs)
        Text(rating.oneDecimal).font(.smallStrong)
        Text("(\(count))").font(.small).foregroundStyle(Color.mid)
      }
    } else {
      Text("No ratings yet").font(.small).foregroundStyle(Color.mid)
    }
  }
}
