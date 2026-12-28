import SwiftUI

struct BoardsScreen: View {
  private struct Query: Equatable { var text = ""; var type: BoardKind?; var sizes: Sizes = [:]; var order = BoardOrder.talked; var changes = 0; var stock = 0 }
  private enum Feed { case loading, failed, ready(HomePage) }
  private enum Status { case loading, failed, ready(hasMore: Bool) }

  @Environment(AppModel.self) private var app
  @State private var query = Query()
  @State private var isFiltering = false
  @State private var position = ScrollPosition(edge: .top)
  @State private var boards: [Board] = []
  @State private var all: [Board] = []
  @State private var status = Status.loading
  @State private var shapers: [Shaper] = []
  @State private var pair: [Board] = []
  @State private var fins: [Fin] = []
  @State private var feed = Feed.loading
  @State private var upcoming: HomePage?

  private var typed: String { query.text.trimmingCharacters(in: .whitespaces) }
  private var showsFeed: Bool { typed.isEmpty && query.type == nil && query.sizes.isEmpty }
  private var makers: [Shaper] {
    guard !typed.isEmpty, versus == nil else { return [] }
    let named = shapers.filter { $0.name.localizedStandardContains(typed) }
    guard named.isEmpty, let found = boards.first, boards.allSatisfy({ $0.shaperId == found.shaperId }) else { return named }
    return shapers.filter { $0.id == found.shaperId }
  }
  private var versus: [String]? {
    typed.wholeMatch(of: /(.+?)\s+(?:vs?\.?|or)\s+(.+)/.ignoresCase()).map { [String($0.1), String($0.2)] }
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        if app.member == .guest && typed.isEmpty {
          Headline("It's the board, silly.").padding(.top, 8)
          Text("What boards actually ride like, from the people riding them.").font(.copy).foregroundStyle(Color.mid).padding(.top, 4).padding(.bottom, 12)
        }
        PickRow(options: [nil] + BoardKind.allCases, name: "type", picked: $query.type, label: \.rawValue.asSentence) { filter }.padding(.bottom, 12)
        if showsFeed {
          switch feed {
          case .loading: Color.well.frame(height: 392).clipShape(.rect(cornerRadius: .posterRadius)).accessibilityLabel("Loading")
          case .failed: EmptyView()
          case .ready(let home): HomeFeed(home: home, shuffle: shuffle)
          }
        }
        if !query.sizes.isEmpty {
          HStack(spacing: 16) {
            Text(Measure.describe(query.sizes)).font(.copyStrong)
            Button("Any size") { query.sizes = [:] }.buttonStyle(.link).foregroundStyle(Color.mid).accessibilityIdentifier("any-size")
          }
        }
        if versus == nil { order }
        if pair.count == 2 {
          row(.compare(pair[0].id, pair[1].id)) {
            HStack(spacing: 8) { ForEach(pair) { BoardPicture($0, height: 60) } }.padding(.vertical, 12)
            Text("Compare \(pair[0].name) and \(pair[1].name)").font(.copyStrong).multilineTextAlignment(.leading)
          }
        }
        ForEach(makers) { maker in
          row(.shaper(maker.id)) {
            VStack(alignment: .leading, spacing: 0) {
              Text(maker.name).font(.copyStrong)
              Text(["Shaper", maker.location, plural(maker.stats?.boardCount ?? 0, "board")].compactMap(\.self).joined(separator: " · ")).font(.small).foregroundStyle(Color.mid)
            }
            .multilineTextAlignment(.leading)
          }
        }
        if !typed.isEmpty && versus == nil { ForEach(fins) { FinLink(fin: $0) } }
        Tiles(slots: versus == nil ? boards.map { Slot(board: $0) } : [], onEnd: more).padding(.vertical, 12)
        footer
      }
      .padding(.horizontal, 20)
    }
    .scrollPosition($position)
    .background(Color.paper.ignoresSafeArea())
    .searchable(text: $query.text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Board or shaper")
    .autocorrectionDisabled()
    .onChange(of: [query.text, query.type?.rawValue]) { position.scrollTo(edge: .top) }
    .onChange(of: typed.isEmpty) { if !typed.isEmpty { (query.type, query.sizes) = (nil, [:]) } }
    .sheet(isPresented: $isFiltering) { FilterScreen(type: $query.type, sizes: $query.sizes, found: found?.count, hasMore: found?.hasMore ?? false) }
    .refreshable { shuffle(); await app.stock() }
    .task(id: Query(text: typed, type: query.type, sizes: query.sizes, order: query.order, changes: app.changes, stock: app.restocked)) {
      await search()
    }
    .task(id: app.changes) { await prepareHome() }
    .task {
      shapers = (try? await Reads.$now.withValue(.saved) { try await Glidr.shapers() }) ?? []
      shapers = (try? await Glidr.shapers()) ?? shapers
    }
  }

  private func shuffle() {
    if let upcoming { withAnimation { feed = .ready(upcoming) } }
    Task { await prepareHome() }
  }

  private func prepareHome() async {
    if case .loading = feed, let saved = try? await Reads.$now.withValue(.saved, operation: { try await Glidr.home(seed: "") }) { feed = .ready(saved) }
    do {
      let fresh = try await Glidr.home(seed: UUID().uuidString)
      upcoming = fresh
      feed = if case .ready(let home) = feed { .ready(HomePage(highlights: home.highlights, picks: home.picks, latest: fresh.latest)) } else { .ready(fresh) }
    } catch {
      if !Task.isCancelled, case .loading = feed { feed = .failed }
    }
  }

  private var found: (count: Int, hasMore: Bool)? {
    if case .ready(let hasMore) = status { all.isEmpty ? (boards.count, hasMore) : (all.count, false) } else { nil }
  }

  private var order: some View {
    HStack {
      Heading(showsFeed ? "Every board" : found.map { $0.hasMore ? "\($0.count)+ boards" : plural($0.count, "board") } ?? "Boards")
      Spacer()
      Menu {
        Picker("Order", selection: $query.order) { ForEach(BoardOrder.allCases, id: \.self) { Text($0.label) } }
      } label: {
        HStack(spacing: 4) { Text(query.order.label).font(.smallStrong); Icon(.expand, size: .xs) }.foregroundStyle(Color.ink).frame(minHeight: 44).contentShape(.rect)
      }
      .accessibilityIdentifier("order")
    }
    .padding(.top, showsFeed ? 24 : 0)
  }

  private var filter: some View {
    let isOn = !query.sizes.isEmpty
    return Button { isFiltering = true } label: {
      Icon(.filter, size: .s).foregroundStyle(isOn ? Color.paper : .ink)
        .frame(width: 44, height: 36).background(isOn ? Color.brand : .well, in: .capsule)
        .frame(height: 44).contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityLabel("Filter")
    .accessibilityValue(Measure.describe(query.sizes))
    .accessibilityIdentifier("filter")
  }

  private func row(_ page: Page, @ViewBuilder _ content: () -> some View) -> some View {
    NavigationLink(value: page) {
      HStack(spacing: 16) { content(); Spacer(minLength: 0); Icon(.forward, size: .xs).foregroundStyle(Color.faint) }.frame(minHeight: 72).contentShape(.rect)
    }
    .foregroundStyle(Color.ink)
    .underlined()
  }

  @ViewBuilder private var footer: some View {
    switch status {
    case .loading: if boards.isEmpty { ProgressView().frame(maxWidth: .infinity, minHeight: 200) }
    case .failed:
      VStack(alignment: .leading, spacing: 12) {
        Heading("Couldn't load the boards.")
        Button("Try again") { Task { await search() } }.buttonStyle(.small(.quiet))
      }
    case .ready(let hasMore):
      if versus == nil && !hasMore {
        if boards.isEmpty && fins.isEmpty {
          VStack(alignment: .leading, spacing: 4) {
            Heading(!query.sizes.isEmpty ? "Nothing that size." : typed.isEmpty ? "None of those yet." : "No “\(typed)” yet.")
            Text("Obscure shaper? Local legend? We want it all.").font(.copy).foregroundStyle(Color.mid)
            Button("Add it and rate it") { app.sheet = .rate(nil) }.buttonStyle(.small(.main)).padding(.top, 16)
          }
        } else {
          Button("Not here? Add it") { app.sheet = .rate(nil) }.buttonStyle(.link).frame(maxWidth: .infinity)
        }
      }
    }
  }

  private func search() async {
    if versus == nil, let shelf = app.shelf {
      let known = shelf.boards(search: typed, type: query.type, sizes: query.sizes, order: query.order)
      if !known.isEmpty || typed.isEmpty {
        (all, boards, pair, status) = (known, Array(known.prefix(Glidr.pageSize)), [], .ready(hasMore: known.count > Glidr.pageSize))
        fins = typed.count < 2 ? [] : Array(shelf.fins(search: typed).prefix(3))
        return
      }
    }
    all = []
    if isFiltering { status = .loading }
    if !typed.isEmpty { try? await Task.sleep(for: .milliseconds(120)) }
    guard !Task.isCancelled else { return }
    do {
      if let versus {
        async let left = Glidr.boards(search: versus[0], limit: 1)
        async let right = Glidr.boards(search: versus[1], limit: 1)
        let found = try await left + right
        pair = found.count == 2 && found[0].id != found[1].id ? found : []
      } else {
        pair = []
        async let matching = typed.count < 2 ? [] : Glidr.fins(search: typed, limit: 3)
        boards = try await Glidr.boards(search: typed, type: query.type, sizes: query.sizes, order: query.order)
        fins = (try? await matching) ?? []
      }
      status = .ready(hasMore: boards.count == Glidr.pageSize)
    } catch where !Task.isCancelled { status = .failed } catch {}
  }

  private func more() {
    guard case .ready(hasMore: true) = status else { return }
    if !all.isEmpty {
      boards = Array(all.prefix(boards.count + Glidr.pageSize))
      status = .ready(hasMore: boards.count < all.count)
      return
    }
    status = .loading
    Task {
      do {
        let page = try await Glidr.boards(search: typed, type: query.type, sizes: query.sizes, order: query.order, offset: boards.count)
        let known = Set(boards.map(\.id))
        boards += page.filter { !known.contains($0.id) }
        status = .ready(hasMore: page.count == Glidr.pageSize)
      } catch { status = .failed }
    }
  }
}
