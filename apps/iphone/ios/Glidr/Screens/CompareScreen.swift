import SwiftUI

struct CompareScreen: View {
  @Environment(AppModel.self) private var app
  @Environment(\.accessibilityReduceMotion) private var isStill
  let left, right: String
  @State private var isPast = false

  var body: some View {
    Loading(key: "\(left) \(right)") { [left, right] in try await Glidr.comparison(left, right) } outline: {
      ScrollView {
        if let one = app.shelf?.board(left), let other = app.shelf?.board(right) {
          let outline = Comparison(one, other)
          faces(outline, inks(outline))
        }
        ProgressView().frame(maxWidth: .infinity, minHeight: 200)
      }
    } content: { comparison in
      let inks = inks(comparison)
      ScrollView {
        VStack(spacing: 0) {
          faces(comparison, inks).onGeometryChange(for: Bool.self) { $0.frame(in: .scrollView).maxY < 0 } action: { isPast = $0 }
          notes(comparison, inks.map(\.chart)).padding(.horizontal, 20).padding(.vertical, 24)
        }
      }
      .overlay(alignment: .top) { if isPast { pinned(comparison, inks) } }
      .animation(isStill ? nil : .snappy(duration: 0.2), value: isPast)
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .compare(left, right)) } }
  }

  private func inks(_ comparison: Comparison) -> [Ink] {
    comparison.sides[0].board.ink == .blue && comparison.sides[1].board.ink != .blue ? [.blue, .red] : [.red, .blue]
  }

  private func pinned(_ comparison: Comparison, _ inks: [Ink]) -> some View {
    HStack(spacing: 16) {
      ForEach(0..<2, id: \.self) { side in
        HStack(spacing: 8) {
          if side == 0 { Circle().fill(inks[side].chart).frame(width: 12) }
          Text(comparison.sides[side].board.name).font(.smallStrong).foregroundStyle(Color.ink).lineLimit(1)
          if side == 1 { Circle().fill(inks[side].chart).frame(width: 12) }
        }
        .frame(maxWidth: .infinity, alignment: side == 0 ? .leading : .trailing)
      }
    }
    .padding(.horizontal, 20)
    .frame(height: 48)
    .background { Color.paper.ignoresSafeArea(edges: .top) }
    .underlined()
    .transition(.opacity)
    .accessibilityHidden(true)
  }

  private func faces(_ comparison: Comparison, _ inks: [Ink]) -> some View {
    let scale = 240 / max(comparison.sides[0].board.drawnLength, comparison.sides[1].board.drawnLength)
    return HStack(alignment: .top, spacing: 0) {
      ForEach(0..<2, id: \.self) { side in
        let board = comparison.sides[side].board
        VStack(alignment: .leading, spacing: 0) {
          BoardPicture(board, height: board.drawnLength * scale, lift: .poster).frame(maxWidth: .infinity, minHeight: 268, alignment: .bottom)
          VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: Page.board(board.id)) {
              Name(board.name, size: .s)
            }
            Spacer(minLength: 0)
            Button("Change") { app.sheet = .compare(with: comparison.sides[1 - side].board, side: side) }.buttonStyle(.link)
          }
          .padding(.leading, 16).padding(.trailing, 12).padding(.top, 20)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .padding(.bottom, 12)
        .background(inks[side].color)
      }
    }
    .foregroundStyle(.white)
    .tint(.white)
    .fixedSize(horizontal: false, vertical: true)
    .clipShape(.rect(cornerRadius: .posterRadius))
    .padding(.horizontal, 20).padding(.top, 8)
  }

  private func notes(_ comparison: Comparison, _ tints: [Color]) -> some View {
    let boards = comparison.sides.map(\.board), facts = comparison.sides.map(\.facts)
    return VStack(alignment: .leading, spacing: 0) {
      Text(comparison.verdict).font(.page).tracking(-0.7).tightLines(33).accessibilityAddTraits(.isHeader).accessibilityIdentifier("verdict")
      Text(boards.contains { $0.opinionCount > 0 } ? "Going by \(plural(boards[0].opinionCount, "opinion")) on the \(boards[0].name) and \(boards[1].opinionCount) on the \(boards[1].name)." : "No ratings yet")
        .font(.small).foregroundStyle(Color.mid).padding(.top, 8).padding(.bottom, 24)

      if !comparison.riddenBoth.isEmpty {
        Section("Ridden both") {
          VStack(spacing: 0) {
            ForEach(comparison.riddenBoth) { rider in
              Versus { Stars(rating: Double(rider.ratings[0]), size: .xs) } middle: {
                NavigationLink(value: Page.surfer(rider.userId)) { Text(rider.username).font(.copyStrong) }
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
          if boards.allSatisfy({ $0.stockSizes == nil }) { label("No sizes listed.").frame(maxWidth: .infinity, alignment: .leading) }
        }
      }
      if comparison.sides.contains(where: { $0.best != nil }) {
        Section("In their words") {
          VStack(spacing: 12) {
            ForEach(comparison.sides, id: \.board.id) { side in
              if let best = side.best { OpinionCard(opinion: best, board: side.board, showsBoard: true) }
            }
          }
        }
      }
      Section("Ridden either? Tap a star.") {
        VStack(spacing: 0) {
          ForEach(comparison.sides, id: \.board.id) { side in
            BoardRow(board: side.board) {
              if let mine = side.myRating {
                Button("You gave it \(mine)") { app.sheet = .rate(side.board) }.buttonStyle(.link)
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
  private func rating(_ board: Board) -> some View { Text(board.avgRating?.oneDecimal ?? "–").displayed(DisplaySize.s.rawValue) }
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
    .underlined()
  }
}

struct BoardRow<End: View>: View {
  let board: Board
  @ViewBuilder let end: End

  var body: some View {
    HStack(spacing: 16) {
      BoardPicture(board, height: 52).frame(width: 64, height: 64).background(Color.well, in: .rect(cornerRadius: .wellRadius))
      VStack(alignment: .leading, spacing: 2) {
        Text(board.name).font(.copyStrong).lineLimit(2)
        Text(board.shaper).font(.small).foregroundStyle(Color.mid).lineLimit(1).minimumScaleFactor(0.8)
      }
      Spacer(minLength: 0)
      end
    }
    .foregroundStyle(Color.ink)
    .multilineTextAlignment(.leading)
    .frame(minHeight: 88).contentShape(.rect)
    .underlined()
  }
}
