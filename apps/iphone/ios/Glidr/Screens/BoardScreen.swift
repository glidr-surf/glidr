import SwiftUI

struct BoardScreen: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    Loading(key: id) { [id] in try await Glidr.boardPage(id) } outline: {
      if let board = app.shelf?.board(id) {
        ScrollView {
          VStack(spacing: 0) {
            Poster(board: board)
            VStack(alignment: .leading, spacing: 0) {
              Verdict(board: board, canRate: app.surfer == nil)
              ProgressView().frame(maxWidth: .infinity, minHeight: 200)
            }
            .foregroundStyle(Color.ink).padding(20)
          }
        }
        .ignoresSafeArea(edges: .top)
        .toolbar { actions(nil) }
      } else {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    } content: { page in
      ScrollView {
        VStack(spacing: 0) {
          Poster(board: page.board)
          Facts(page: page).padding(20)
        }
      }
      .ignoresSafeArea(edges: .top)
      .toolbar { actions(page) }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbarBackground(.thinMaterial, for: .navigationBar)
    .toolbarBackgroundVisibility(.visible, for: .navigationBar)
  }

  @ToolbarContentBuilder private func actions(_ page: BoardPage?) -> some ToolbarContent {
    if page?.opinions.contains(where: { $0.isMine && $0.owned == .now }) != true {
      ToolbarItem(placement: .topBarTrailing) { Bookmark(boardId: id, isWished: page?.isWished ?? false).solid() }
    }
    if let board = page?.board ?? app.shelf?.board(id), board.pending != true {
      ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .board(id)).solid() }
    }
  }
}

private struct Poster: View {
  @Environment(AppModel.self) private var app
  @Environment(\.openURL) private var openURL
  let board: Board

  var body: some View {
    let tall = min(400, 300 + (board.drawnLength - 66) * 2.5)
    HStack(alignment: .center, spacing: 12) {
      VStack(alignment: .leading, spacing: 0) {
        Spacer(minLength: 0)
        NavigationLink(value: Page.shaper(board.shaperId)) { Text(board.shaper).font(.copyStrong).multilineTextAlignment(.leading).padding(.top, 8).padding(.bottom, 4) }
        Name(board.name, size: .l).accessibilityAddTraits(.isHeader).accessibilityIdentifier("board-name")
        Text(stock).font(.small).padding(.top, 12)
        credit
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      BoardPicture(board, height: tall, lift: .poster)
      if let length = board.length { Ruler(length: length).frame(height: tall) }
    }
    .foregroundStyle(board.ink.text)
    .tint(board.ink.text)
    .padding(.horizontal, 20).padding(.bottom, 32).padding(.top, 128)
    .frame(minHeight: 540)
    .background(board.ink.color, in: .rect(bottomLeadingRadius: .posterRadius, bottomTrailingRadius: .posterRadius))
    .background(alignment: .top) { board.ink.color.frame(height: 1000).offset(y: -900) }
  }

  private var stock: String {
    let sizes = board.stockSizes ?? []
    let measures = sizes.count > 1
      ? [Dims.range(sizes, \.length, format: Dims.feet), Dims.range(sizes, \.volume, format: Dims.number).map { "\($0) L" }].compactMap(\.self)
      : [Dims(board).description].filter { !$0.isEmpty }
    return ([board.type.rawValue.asSentence] + measures).joined(separator: "\n")
  }

  @ViewBuilder private var credit: some View {
    if board.photo == nil {
      if board.pending != true {
        Button("Got one? Add a photo") { app.sheet = .rate(board) }.buttonStyle(.link)
      }
    } else if board.imageBy != nil {
      let surfer = board.imageByName ?? "a surfer"
      HStack(spacing: 12) {
        Text("Photo by \(surfer)").font(.tinyStrong)
        Button("Report photo") {
          openURL(URL(string: "mailto:contact@glidr.surf")!.appending(queryItems: [.init(name: "subject", value: "Photo of \(board.name), \(board.id)")]))
        }.buttonStyle(LinkButton(font: .tinyStrong))
      }
    } else {
      ProductCredit(maker: board.shaper, name: board.name, source: board.sourceUrl)
        .foregroundStyle(board.ink.text)
    }
  }
}

private struct AnglesView: View {
  let angles: Angles
  let board: Board

  private var shown: [(name: String, picture: Picture, ratio: CGFloat)] {
    [("Bottom", angles.bottom, 4), ("Rocker", angles.side, 11)].compactMap { name, picture, ratio in picture.map { (name, $0, ratio) } }
  }

  var body: some View {
    if !shown.isEmpty {
      Section(shown.map(\.name).joined(separator: " and ").asSentence) {
        VStack(spacing: 24) {
          ForEach(shown, id: \.name) { name, picture, ratio in
            RemoteImage(url: picture.url) { Color.clear.aspectRatio(ratio, contentMode: .fit) }
              .frame(maxWidth: .infinity)
              .lifted()
              .accessibilityElement().accessibilityLabel(name).accessibilityIdentifier(name.lowercased()).accessibilityAddTraits(.isImage)
          }
        }
        .padding(.vertical, 4)
        .card()
        ProductCredit(maker: board.shaper, name: board.name, source: board.sourceUrl).foregroundStyle(Color.mid)
      }
    }
  }
}

private struct Ruler: View {
  let length: Double

  var body: some View {
    HStack(spacing: 12) {
      Rectangle().frame(width: .inkLine)
        .overlay(alignment: .top) { Rectangle().frame(width: 9, height: .inkLine) }
        .overlay(alignment: .bottom) { Rectangle().frame(width: 9, height: .inkLine) }
      Text(Dims.feet(length)).font(.tinyStrong).fixedSize()
    }
  }
}

struct Score<Ask: View>: View {
  let rating: Double?
  let count: Int
  var again: String?
  let name: String
  @ViewBuilder let ask: Ask

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      if let rating {
        HStack(spacing: 8) {
          Text(rating.oneDecimal).displayed(DisplaySize.l.rawValue).accessibilityIdentifier(name)
          Icon(.starFull, size: .m)
          Spacer(minLength: 0)
          VStack(alignment: .trailing, spacing: 0) {
            Text(plural(count, "opinion")).font(.copyStrong)
            if let again { Text("\(again) would buy it again").font(.small).foregroundStyle(Color.mid) }
          }
        }
      } else {
        Heading("No ratings yet")
      }
      ask
    }
    .card()
  }
}

private struct Verdict: View {
  @Environment(AppModel.self) private var app
  let board: Board
  var again: String?
  var mine: Opinion?
  var canRate = true

  var body: some View {
    VStack(spacing: 8) {
      if board.pending == true { PendingNotice() }
      Score(rating: board.avgRating, count: board.opinionCount, again: again, name: "rating") {
        if canRate {
          Rule()
          if let mine {
            HStack {
              Text("You gave it \(plural(mine.rating, "star"))").font(.copyStrong)
              Spacer()
              Button("Edit") { app.sheet = .rate(board) }.buttonStyle(.link)
            }
            .padding(.vertical, -8)
          } else {
            VStack(alignment: .leading, spacing: 0) {
              Text("Ridden it? Tap a star.").font(.copyStrong)
              TapStars { app.sheet = .rate(board, stars: $0) }
            }
          }
        }
      }
      Button { app.sheet = .compare(with: board, side: 1) } label: {
        HStack {
          Text("Compare it with another").font(.copyStrong)
          Spacer()
          Icon(.forward, size: .xs).foregroundStyle(Color.faint)
        }
        .frame(minHeight: 72).contentShape(.rect)
      }
      .buttonStyle(.plain).underlined().accessibilityIdentifier("compare")
    }
  }
}

private struct Facts: View {
  @Environment(AppModel.self) private var app
  let page: BoardPage
  @State private var showsAllSizes = false

  private var facts: BoardFacts { page.facts }
  private var tint: Color { page.board.ink.chart }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Verdict(board: page.board, again: facts.buyAgain.asked > 1 ? again : nil, mine: page.opinions.first(where: \.isMine))
      AnglesView(angles: page.angles, board: page.board)
      if page.opinions.isEmpty && !page.videos.isEmpty { Watch(videos: page.videos) }
      if !facts.rides.isEmpty {
        Section("How it rides") {
          VStack(alignment: .leading, spacing: 0) {
            ForEach(Ride.all, id: \.key) { ride in
              if let values = facts.rides[ride.key] { Scale(ride: ride, dots: values.map { .init(value: $0, color: tint) }) }
            }
            Text("Each dot is one surfer. A number means that many agree.").font(.small).foregroundStyle(Color.mid)
          }
        }
      }
      if !page.opinions.isEmpty {
        Section(title: "Opinions") {
          if let surfer = app.surfer, (surfer.weight ?? "").isEmpty {
            Button("My size first") { app.sheet = .settings }.buttonStyle(.link)
          }
        } content: {
          VStack(spacing: 12) { ForEach(page.opinions) { OpinionCard(opinion: $0, board: page.board) } }
        }
      }
      if !facts.waves.isEmpty { Section("What they rode it in") { WaveBars(sides: [(facts, tint)]) } }
      if !details.isEmpty {
        Section("The details") {
          Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 8) {
            ForEach(details, id: \.0) { label, value in GridRow { Text(label).foregroundStyle(Color.mid).frame(width: 104, alignment: .leading); Text(value).font(.copyStrong) } }
          }
          .font(.copy)
        }
      }
      Section("Favourite fins in it") {
        VStack(alignment: .leading, spacing: 0) {
          ForEach(page.favouriteFins) { FinLink(fin: $0) }
          if page.favouriteFins.isEmpty { Text("None named yet.").font(.copy).foregroundStyle(Color.mid) }
          Button(page.opinions.first(where: \.isMine)?.fin == nil ? "Say yours" : "Change yours") { app.sheet = .rate(page.board, opensFins: true) }
            .buttonStyle(.link).accessibilityIdentifier("say-fins")
        }
      }
      if let constructions = page.board.constructions, !constructions.isEmpty {
        Section("Construction") {
          Text(constructions.joined(separator: " · ")).font(.copy)
        }
      }
      if let sizes = page.board.stockSizes, !sizes.isEmpty {
        Section("Stock sizes") {
          VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(sizes.prefix(showsAllSizes ? sizes.count : 5).enumerated()), id: \.offset) { _, size in
              HStack {
                Text(Dims.feet(size.length)).font(.copyStrong).frame(width: 80, alignment: .leading)
                Text("\(Dims.fraction(size.width)) × \(Dims.fraction(size.thickness))")
                Spacer()
                if let volume = size.volume { Text("\(Dims.number(volume)) L").foregroundStyle(Color.mid) }
              }
              .font(.copy).frame(minHeight: 48).underlined()
            }
            if sizes.count > 5 && !showsAllSizes {
              Button("All \(sizes.count) sizes") { withAnimation { showsAllSizes = true } }.buttonStyle(.link)
            }
          }
        }
      }
      if !page.opinions.isEmpty && !page.videos.isEmpty { Watch(videos: page.videos) }
    }
    .foregroundStyle(Color.ink)
  }

  private var again: String {
    let (yes, asked) = (facts.buyAgain.yes, facts.buyAgain.asked)
    return yes == asked ? (yes == 2 ? "Both" : "All \(yes)") : yes == 0 ? "None" : "\(yes) of \(asked)"
  }

  private var details: [(String, String)] {
    let listed = { (tags: [String]) in tags.map(\.asSentence).joined(separator: ", ") }
    let lengths = facts.lengths.count > 1 ? "\(facts.lengths[0]) to \(facts.lengths.last!)" : facts.lengths.first ?? ""
    return [("Ridden at", lengths), ("Fins", listed(facts.fins)), ("Mostly a", listed(facts.roles)), ("Conditions", listed(facts.conditions))]
      .filter { !$0.1.isEmpty }
  }
}
