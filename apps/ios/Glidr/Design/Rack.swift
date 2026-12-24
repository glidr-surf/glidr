import SwiftUI

struct Rack: View {
  struct Slot: Identifiable {
    let board: Board
    var opinion: Opinion?
    var id: String { board.id }
  }

  let slots: [Slot]
  var onEnd: () -> Void = {}

  private let columns = Array(repeating: GridItem(.flexible(), spacing: 0, alignment: .bottom), count: 3)

  var body: some View {
    LazyVGrid(columns: columns, spacing: 32) {
      ForEach(slots) { slot in
        NavigationLink(value: Page.board(slot.board.id)) { RackSlot(slot: slot) }
          .buttonStyle(Lifted())
          .accessibilityIdentifier("board-\(slot.id)")
          .onAppear { if slot.id == slots.last?.id { onEnd() } }
      }
    }
  }
}

private struct RackSlot: View {
  let slot: Rack.Slot

  var body: some View {
    VStack(spacing: 0) {
      BoardPicture(slot.board, photo: slot.opinion?.photo?.url, height: slot.board.drawnLength * 1.95).padding(.horizontal, 4)
      Color.ink.frame(height: 1.5)
      VStack(spacing: 3) {
        Text(slot.board.name.uppercased()).font(.display(21)).tightLines(21).lineLimit(2).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
        Text(slot.board.shaper).font(.small).foregroundStyle(Color.mid).lineLimit(1)
        if let opinion = slot.opinion {
          Stars(rating: Double(opinion.rating), size: 12)
        } else if let rating = slot.board.avgRating {
          HStack(spacing: 4) {
            Image(systemName: "star.fill").font(.system(size: 11))
            Text(rating.oneDecimal).font(.smallBold)
            Text("(\(slot.board.opinionCount))").font(.small).foregroundStyle(Color.mid)
          }
        }
      }
      .padding(.top, 12).padding(.horizontal, 6)
      .frame(height: 96, alignment: .top)
    }
    .foregroundStyle(Color.ink)
    .contentShape(.rect)
    .accessibilityElement(children: .combine)
  }
}

private struct Lifted: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.offset(y: configuration.isPressed ? -6 : 0).animation(.snappy(duration: 0.2), value: configuration.isPressed)
  }
}
