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
              Score(board: board).padding(.bottom, 28)
              if app.surfer == nil { Ridden(board: board) }
              ProgressView().frame(maxWidth: .infinity, minHeight: 200)
            }
            .foregroundStyle(Color.ink).padding(.horizontal, 20).padding(.top, 28)
          }
        }
        .ignoresSafeArea(edges: .top)
      } else {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    } content: { page in
      ScrollView {
        VStack(spacing: 0) {
          Poster(board: page.board)
          AnglesView(angles: page.angles, shaper: page.board.shaper)
          Facts(page: page).padding(.horizontal, 20).padding(.top, 28)
        }
      }
      .ignoresSafeArea(edges: .top)
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .board(id)) }
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbarBackground(.hidden, for: .navigationBar)
  }
}

private struct Poster: View {
  @Environment(AppModel.self) private var app
  @Environment(\.openURL) private var openURL
  let board: Board

  var body: some View {
    let text = board.ink.text
    let tall = min(420, 300 + (board.drawnLength - 66) * 2.5)
    HStack(alignment: .center, spacing: 12) {
      VStack(alignment: .leading, spacing: 0) {
        Spacer(minLength: 0)
        NavigationLink(value: Page.shaper(board.shaperId)) { Text(board.shaper).underline().frame(minHeight: 44, alignment: .bottom) }
        Headline(board.name.replacing(" ", with: "\n"), size: .xxl)
        Text(stock).padding(.top, 12)
        credit
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      BoardPicture(board, height: tall, lift: .poster)
      if let length = board.length { Ruler(length: length).frame(height: tall) }
    }
    .font(.smallMedium)
    .foregroundStyle(text)
    .padding(.horizontal, 20).padding(.bottom, 28).padding(.top, 120)
    .frame(minHeight: 560)
    .background(board.ink.color)
  }

  private var stock: String {
    let kind = board.type.rawValue.asSentence
    guard let sizes = board.stockSizes, sizes.count > 1 else {
      let size = Dims(board).description
      return size.isEmpty ? kind : "\(kind), stock size\n\(size)"
    }
    let lengths = Dims.range(sizes, \.length, format: Dims.feet)!
    let litres = Dims.range(sizes, \.volume, format: Dims.number).map { "\n\($0) litres" } ?? ""
    return "\(kind), \(lengths)\(litres)"
  }

  @ViewBuilder private var credit: some View {
    if let source = board.sourceUrl.flatMap(URL.init(string:)) {
      Button(board.photo != nil && board.imageBy == nil ? "Photo: \(board.shaper)" : "See it at \(board.shaper)") { openURL(source) }.buttonStyle(.link)
    } else if board.photo != nil && board.imageBy == nil {
      Text("Photo: \(board.shaper)").padding(.top, 12)
    }
    if let surfer = board.imageByName {
      HStack(spacing: 12) {
        Text("Photo by \(surfer)")
        Button("Report") {
          openURL(URL(string: "mailto:dominik.harz@gmail.com")!.appending(queryItems: [.init(name: "subject", value: "Photo of \(board.name), \(board.id)")]))
        }.buttonStyle(.link)
      }
    }
    if board.photo == nil { Button("Got one? Add a photo") { app.sheet = .rate(board) }.buttonStyle(.link) }
  }
}

private struct AnglesView: View {
  let angles: Angles
  let shaper: String

  private var shown: [(name: String, picture: Picture, ratio: CGFloat)] {
    [("Bottom", angles.bottom, 4), ("Rocker", angles.side, 11)].compactMap { name, picture, ratio in picture.map { (name, $0, ratio) } }
  }

  var body: some View {
    if !shown.isEmpty {
      VStack(alignment: .leading, spacing: 20) {
        HStack {
          Heading(shown.map(\.name).joined(separator: " and ").asSentence)
          Spacer()
          Text("Photo: \(shaper)").font(.small).foregroundStyle(Color.mid)
        }
        ForEach(shown, id: \.name) { name, picture, ratio in
          RemoteImage(url: picture.url) { Color.clear.aspectRatio(ratio, contentMode: .fit) }
            .frame(maxWidth: .infinity)
            .shadow(color: .ink.opacity(0.22), radius: 3, y: 5)
            .accessibilityElement().accessibilityLabel(name).accessibilityIdentifier(name.lowercased()).accessibilityAddTraits(.isImage)
        }
      }
      .foregroundStyle(Color.ink)
      .padding(.horizontal, 20).padding(.top, 28)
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
      Text(Dims.feet(length)).fixedSize()
    }
  }
}

private struct Score: View {
  let board: Board
  var again: String?

  var body: some View {
    if let rating = board.avgRating {
      HStack(spacing: 20) {
        Text(rating.oneDecimal).font(.display(.xxl)).accessibilityIdentifier("rating")
        VStack(alignment: .leading, spacing: 4) {
          Stars(rating: rating, size: .m)
          Text(board.opinionCount == 1 ? "One opinion so far" : plural(board.opinionCount, "opinion"))
          if let again { Text("\(again) would buy it again") }
        }
        .font(.copy)
      }
    } else {
      VStack(alignment: .leading, spacing: 4) {
        Text("Nobody's owned up to riding this yet.").font(.title)
        Text("First one in sets the tone.").font(.copy).foregroundStyle(Color.mid)
      }
    }
  }
}

private struct Ridden: View {
  @Environment(AppModel.self) private var app
  let board: Board
  var mine: Opinion?

  var body: some View {
    Section {
      if let mine {
        HStack {
          Text("You gave it \(plural(mine.rating, "star"))").font(.copyBold)
          Spacer()
          Button("Edit") { app.sheet = .rate(board) }.buttonStyle(.outline)
        }
      } else {
        VStack(alignment: .leading, spacing: 0) {
          Text("Ridden it? Tap a star.").font(.copyBold)
          TapStars { app.sheet = .rate(board, stars: $0) }
        }
      }
    }
    Button { app.sheet = .compare(with: board, side: 1) } label: {
      HStack {
        Text("Torn between two? Compare it")
        Spacer()
        Icon(.forward, size: .xs).foregroundStyle(Color.mid)
      }
      .font(.copy).frame(minHeight: 60).contentShape(.rect)
    }
    .buttonStyle(.plain).overlay(alignment: .top) { Rule() }.accessibilityIdentifier("compare")
  }
}

private struct Facts: View {
  @Environment(AppModel.self) private var app
  let page: BoardPage
  @State private var showsAllSizes = false

  private var facts: BoardFacts { page.facts }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Score(board: page.board, again: facts.buyAgain.asked > 1 ? again : nil).padding(.bottom, 28)
      Ridden(board: page.board, mine: page.opinions.first(where: \.isMine))
      if page.opinions.isEmpty && !page.videos.isEmpty { Watch(videos: page.videos) }
      if !facts.rides.isEmpty {
        Section("How it rides") {
          VStack(alignment: .leading, spacing: 0) {
            ForEach(Ride.all, id: \.key) { ride in
              if let values = facts.rides[ride.key] { Scale(ride: ride, dots: values.map { .init(value: $0, color: .surfRed) }) }
            }
            Text("Each dot is one surfer.").font(.small).foregroundStyle(Color.mid)
          }
        }
      }
      if !facts.waves.isEmpty { Section("What they rode it in") { WaveBars(sides: [(facts, .surfBlue)]) } }
      if !details.isEmpty {
        Section("The details") {
          Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 8) {
            ForEach(details, id: \.0) { label, value in GridRow { Text(label).foregroundStyle(Color.mid); Text(value) } }
          }
          .font(.copy)
        }
      }
      Section("Favourite fins in it") {
        VStack(alignment: .leading, spacing: 0) {
          ForEach(page.favouriteFins) { FinLink(fin: $0) }
          if page.favouriteFins.isEmpty { Text("Nobody's said yet.").font(.copy).foregroundStyle(Color.mid) }
          Button(page.opinions.first(where: \.isMine)?.fin == nil ? "Say yours" : "Change yours") { app.sheet = .rate(page.board, opensFins: true) }
            .buttonStyle(.link).font(.copy).accessibilityIdentifier("say-fins")
        }
      }
      if let sizes = page.board.stockSizes, !sizes.isEmpty {
        Section("Stock sizes") {
          VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(sizes.prefix(showsAllSizes ? sizes.count : 5).enumerated()), id: \.offset) { index, size in
              if index > 0 { Rule() }
              HStack {
                Text(Dims.feet(size.length)).font(.copyBold).frame(width: 78, alignment: .leading)
                Text("\(Dims.fraction(size.width)) × \(Dims.fraction(size.thickness))")
                Spacer()
                if let volume = size.volume { Text("\(Dims.number(volume)) L").foregroundStyle(Color.mid) }
              }
              .font(.copy).frame(minHeight: 40)
            }
            if sizes.count > 5 && !showsAllSizes {
              Button("All \(sizes.count) sizes") { withAnimation { showsAllSizes = true } }.buttonStyle(.link).font(.copy)
            }
          }
        }
      }
      if !page.opinions.isEmpty {
        Section(title: "Opinions") {
          if let surfer = app.surfer, (surfer.weight ?? "").isEmpty {
            Button("Put surfers my size first") { app.sheet = .settings }.buttonStyle(.link).font(.small)
          }
        } content: {
          VStack(spacing: 0) { ForEach(page.opinions) { OpinionCard(opinion: $0, board: page.board) } }
        }
        if !page.videos.isEmpty { Watch(videos: page.videos) }
      }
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
