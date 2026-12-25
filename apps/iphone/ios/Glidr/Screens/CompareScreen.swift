import SwiftUI

struct CompareScreen: View {
  @Environment(AppModel.self) private var app
  let left, right: String

  var body: some View {
    Loading(key: "\(left) \(right)") { [left, right] in try await Glidr.comparison(left, right) } outline: {
      ScrollView {
        if let one = app.shelf?.board(left), let other = app.shelf?.board(right) {
          let outline = Comparison(one, other)
          faces(outline, inks(outline))
        }
        ProgressView().frame(maxWidth: .infinity, minHeight: 200)
      }
      .ignoresSafeArea(edges: .top)
    } content: { comparison in
      let inks = inks(comparison)
      ScrollView {
        VStack(spacing: 0) {
          faces(comparison, inks)
          notes(comparison, inks.map(\.color)).padding(.horizontal, 20).padding(.top, 28)
        }
      }
      .ignoresSafeArea(edges: .top)
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbarBackground(.hidden, for: .navigationBar)
    .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .compare(left, right)) } }
  }

  private func inks(_ comparison: Comparison) -> [Ink] {
    comparison.sides[0].board.ink == .blue && comparison.sides[1].board.ink != .blue ? [.blue, .red] : [.red, .blue]
  }

  private func faces(_ comparison: Comparison, _ inks: [Ink]) -> some View {
    let scale = 300 / max(comparison.sides[0].board.drawnLength, comparison.sides[1].board.drawnLength)
    return HStack(alignment: .top, spacing: 0) {
      ForEach(0..<2, id: \.self) { side in
        let board = comparison.sides[side].board
        VStack(alignment: .leading, spacing: 0) {
          BoardPicture(board, height: board.drawnLength * scale, lift: .poster).frame(maxWidth: .infinity, minHeight: 300, alignment: .bottom)
          Color.white.frame(height: .inkLine)
          VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: Page.board(board.id)) {
              Headline(board.name.replacing(" ", with: "\n"))
            }
            Button("Change") { app.sheet = .compare(with: comparison.sides[1 - side].board, side: side) }.buttonStyle(.link).font(.small)
          }
          .padding(.leading, 20).padding(.trailing, 12).padding(.top, 16)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .padding(.top, 120).padding(.bottom, 12)
        .background(inks[side].color)
      }
    }
    .foregroundStyle(.white)
    .fixedSize(horizontal: false, vertical: true)
  }

  private func notes(_ comparison: Comparison, _ tints: [Color]) -> some View {
    let boards = comparison.sides.map(\.board), facts = comparison.sides.map(\.facts)
    return VStack(alignment: .leading, spacing: 0) {
      Text(comparison.verdict.uppercased()).font(.display(.l)).tightLines(.l).accessibilityIdentifier("verdict").accessibilityAddTraits(.isHeader)
      Text(boards.contains { $0.opinionCount > 0 } ? "Going by \(plural(boards[0].opinionCount, "opinion")) on the left and \(boards[1].opinionCount) on the right." : "Nobody has rated either of them yet.")
        .font(.small).foregroundStyle(Color.mid).padding(.top, 8).padding(.bottom, 28)

      if !comparison.riddenBoth.isEmpty {
        Section("Ridden both") {
          VStack(spacing: 0) {
            ForEach(comparison.riddenBoth) { rider in
              Versus { Stars(rating: Double(rider.ratings[0]), size: .xs) } middle: {
                NavigationLink(value: Page.surfer(rider.userId)) { Text(rider.username).font(.copyBold) }
                Text(describeSize(height: rider.height, weight: rider.weight)).font(.small).foregroundStyle(Color.mid)
              } right: { Stars(rating: Double(rider.ratings[1]), size: .xs) }
            }
          }
        }
      }
      if boards.contains(where: { $0.opinionCount > 0 }) {
        Section("Everyone") {
          VStack(spacing: 0) {
            Versus { rating(boards[0]) } middle: { label("Rating") } right: { rating(boards[1]) }
            if facts.contains(where: { $0.buyAgain.asked > 0 }) {
              Versus { again(facts[0]) } middle: { label("Would buy it again") } right: { again(facts[1]) }
            }
          }
        }
      }
      let rides = Ride.all.filter { comparison.averages[$0.key]??.contains { $0 != nil } == true }
      if !rides.isEmpty {
        Section("How they ride") {
          ForEach(rides, id: \.key) { ride in
            Scale(ride: ride, dots: (comparison.averages[ride.key]! ?? []).enumerated().compactMap { side, value in
              value.map { .init(value: $0, color: tints[side], row: side == 0 ? -1 : 1) }
            })
          }
        }
      }
      if facts.contains(where: { !$0.waves.isEmpty }) { Section("What they rode them in") { WaveBars(sides: Array(zip(facts, tints)).map { ($0, $1) }) } }
      Section("Stock sizes") {
        VStack(spacing: 0) {
          sizes("Length", boards.map { Dims.range($0.stockSizes, \.length, format: Dims.feet) })
          sizes("Litres", boards.map { Dims.range($0.stockSizes, \.volume, format: Dims.number) })
          if let same = comparison.sameLitres { sizes("Around \(same.litres) litres", same.sizes.map { "\(Dims.feet($0.length)) × \(Dims.fraction($0.width))" }) }
          if boards.allSatisfy({ $0.stockSizes == nil }) { label("Nobody has measured these yet.").frame(maxWidth: .infinity, alignment: .leading) }
        }
      }
      if comparison.sides.contains(where: { $0.best != nil }) {
        Section("In their words") {
          ForEach(comparison.sides, id: \.board.id) { side in
            if let best = side.best { OpinionCard(opinion: best, board: side.board, showsBoard: true) }
          }
        }
      }
      Section("Ridden either? Tap a star.") {
        VStack(spacing: 0) {
          ForEach(comparison.sides, id: \.board.id) { side in
            BoardRow(board: side.board) {
              if let mine = side.myRating {
                Button("You gave it \(mine)") { app.sheet = .rate(side.board) }.buttonStyle(.link).font(.copy)
              } else {
                TapStars(size: .m, spacing: 12, name: "rate-\(side.board.id)") { app.sheet = .rate(side.board, stars: $0) }
              }
            }
          }
        }
      }
    }
    .foregroundStyle(Color.ink)
  }

  private func label(_ text: String) -> some View { Text(text).font(.copy).foregroundStyle(Color.mid).multilineTextAlignment(.center) }
  private func rating(_ board: Board) -> some View { Text(board.avgRating?.oneDecimal ?? "–").font(.display(.xl)) }
  private func again(_ facts: BoardFacts) -> some View { Text(facts.buyAgain.asked > 0 ? "\(facts.buyAgain.yes) of \(facts.buyAgain.asked)" : "–").font(.copy) }

  @ViewBuilder private func sizes(_ name: String, _ values: [String?]) -> some View {
    if values.contains(where: { $0 != nil }) {
      Versus { Text(values[0] ?? "–").font(.copy) } middle: { label(name) } right: { Text(values[1] ?? "–").font(.copy).multilineTextAlignment(.trailing) }
    }
  }
}

private extension Comparison {
  init(_ one: Board, _ other: Board) {
    let silent = BoardFacts(buyAgain: .init(yes: 0, asked: 0), rides: [:], waves: [:], lengths: [], fins: [], roles: [], conditions: [])
    let sides = [one, other].map { Side(board: $0, facts: silent, best: nil, myRating: nil, wins: []) }
    self.init(sides: sides, isCallable: false, averages: [:], riddenBoth: [], sameLitres: nil)
  }
}

private struct Versus<Left: View, Middle: View, Right: View>: View {
  @ViewBuilder let left: Left
  @ViewBuilder let middle: Middle
  @ViewBuilder let right: Right

  var body: some View {
    HStack {
      left.frame(maxWidth: .infinity, alignment: .leading)
      VStack { middle }.frame(maxWidth: .infinity)
      right.frame(maxWidth: .infinity, alignment: .trailing)
    }
    .frame(minHeight: 48).padding(.vertical, 8)
    .overlay(alignment: .top) { Rule() }
  }
}

struct BoardRow<End: View>: View {
  let board: Board
  @ViewBuilder let end: End

  var body: some View {
    HStack(spacing: 16) {
      BoardPicture(board, height: 60).frame(width: 28)
      VStack(alignment: .leading, spacing: 2) {
        Text(board.name).font(.copyBold)
        Text(board.shaper).font(.small).foregroundStyle(Color.mid)
      }
      Spacer(minLength: 0)
      end
    }
    .foregroundStyle(Color.ink)
    .frame(minHeight: 76).contentShape(.rect)
    .overlay(alignment: .top) { Rule() }
  }
}
