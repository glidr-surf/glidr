import SwiftUI

struct BoardsScreen: View {
  private struct Query: Equatable { var text = ""; var type: BoardKind?; var sizes: Sizes = [:]; var order = BoardOrder.talked; var changes = 0; var stock: String? }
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
  @State private var home: HomePage?
  @State private var upcoming: HomePage?

  private var typed: String { query.text.trimmingCharacters(in: .whitespaces) }
  private var showsFeed: Bool { typed.isEmpty && query.type == nil && query.sizes.isEmpty }
  private var makers: [Shaper] {
    guard !typed.isEmpty else { return [] }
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
          Headline("It's the board,\nsilly.")
          Text("What boards actually ride like, from the people riding them.").font(.copy).padding(.top, 8).padding(.bottom, 12)
        }
        kinds
        if showsFeed, let home { HomeFeed(home: home) { shuffle() } }
        if !query.sizes.isEmpty {
          HStack(spacing: 16) {
            Text(Measure.describe(query.sizes)).font(.copyMedium)
            Button("Any size") { query.sizes = [:] }.buttonStyle(.link).font(.small).foregroundStyle(Color.ink).accessibilityIdentifier("any-size")
          }
          .padding(.top, 12)
        }
        if versus == nil { order }
        if pair.count == 2 {
          row(.compare(pair[0].id, pair[1].id)) {
            HStack(spacing: 8) { ForEach(pair) { BoardPicture($0, height: 60) } }.padding(.vertical, 12)
            Text("Compare \(pair[0].name) and \(pair[1].name)").font(.copyBold)
            Spacer()
          }
        }
        ForEach(makers) { maker in
          row(.shaper(maker.id)) {
            VStack(alignment: .leading) {
              Text(maker.name).font(.copyBold)
              Text(["Shaper", maker.location].compactMap(\.self).joined(separator: ", ")).font(.small).foregroundStyle(Color.mid)
            }
            Spacer()
            Text(plural(maker.stats?.boardCount ?? 0, "board")).font(.copy).foregroundStyle(Color.mid)
          }
        }
        if !typed.isEmpty && versus == nil { ForEach(fins) { FinLink(fin: $0) } }
        Rack(slots: versus == nil ? boards.map { .init(board: $0) } : [], onEnd: more).padding(.top, 16)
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
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .principal) { Image(.logo).resizable().scaledToFit().frame(height: 26).foregroundStyle(Color.ink).accessibilityLabel("Glidr").accessibilityAddTraits(.isHeader) }
      ToolbarItem(placement: .primaryAction) {
        Button("Filter", image: .filter) { isFiltering = true }
          .tint(query.sizes.isEmpty ? Color.ink : .surfRed)
          .accessibilityValue(Measure.describe(query.sizes))
          .accessibilityIdentifier("filter")
      }
    }
    .sheet(isPresented: $isFiltering) { FilterScreen(type: $query.type, sizes: $query.sizes, found: found?.count, hasMore: found?.hasMore ?? false) }
    .refreshable { shuffle(); await app.stock() }
    .task(id: Query(text: typed, type: query.type, sizes: query.sizes, order: query.order, changes: app.changes, stock: app.shelf?.version)) {
      await search()
    }
    .task(id: app.changes) { await prepareHome() }
    .task {
      shapers = (try? await Reads.$now.withValue(.saved) { try await Glidr.shapers() }) ?? []
      shapers = (try? await Glidr.shapers()) ?? shapers
    }
  }

  private func shuffle() {
    if let upcoming { withAnimation { home = upcoming } }
    Task { await prepareHome() }
  }

  private func prepareHome() async {
    if home == nil { home = try? await Reads.$now.withValue(.saved) { try await Glidr.home(seed: "") } }
    guard let fresh = try? await Glidr.home(seed: UUID().uuidString) else { return }
    upcoming = fresh
    home = home.map { HomePage(highlight: $0.highlight, picks: $0.picks, latest: fresh.latest) } ?? fresh
  }

  private var found: (count: Int, hasMore: Bool)? {
    if case .ready(let hasMore) = status { all.isEmpty ? (boards.count, hasMore) : (all.count, false) } else { nil }
  }

  private var order: some View {
    HStack {
      if showsFeed { Heading("Every board") }
      Spacer()
      Menu {
        Picker("Order", selection: $query.order) { ForEach(BoardOrder.allCases, id: \.self) { Text($0.label) } }
      } label: {
        Text(query.order.label).underline().font(.small).foregroundStyle(Color.ink).frame(minHeight: 44).contentShape(.rect)
      }
      .accessibilityIdentifier("order")
    }
    .padding(.top, 12)
  }

  private var kinds: some View {
    ScrollView(.horizontal) {
      HStack(spacing: 20) {
        kind("All", nil)
        ForEach(BoardKind.allCases, id: \.self) { kind($0.rawValue.asSentence, $0) }
        Color.line.frame(width: 1, height: 24)
        NavigationLink(value: Page.shapers) { Text("Shapers").font(.copyMedium).foregroundStyle(Color.mid).frame(minHeight: 44) }
        NavigationLink(value: Page.fins) { Text("Fins").font(.copyMedium).foregroundStyle(Color.mid).frame(minHeight: 44) }.accessibilityIdentifier("fins")
      }
    }
    .scrollIndicators(.hidden)
    .scrollClipDisabled()
  }

  private func kind(_ label: String, _ kind: BoardKind?) -> some View {
    let isOn = query.type == kind
    return Button { query.type = kind } label: {
      Text(label).font(.copyMedium).foregroundStyle(isOn ? Color.ink : .mid).frame(minHeight: 44)
        .overlay(alignment: .bottom) { Color.ink.frame(height: 2).opacity(isOn ? 1 : 0) }
    }
    .accessibilityAddTraits(isOn ? .isSelected : [])
    .accessibilityIdentifier("type-\(label)")
  }

  private func row(_ page: Page, @ViewBuilder _ content: () -> some View) -> some View {
    NavigationLink(value: page) { HStack(spacing: 16, content: content).frame(minHeight: 72).contentShape(.rect) }
      .foregroundStyle(Color.ink)
      .overlay(alignment: .top) { Rule() }
  }

  @ViewBuilder private var footer: some View {
    switch status {
    case .loading: if boards.isEmpty { ProgressView().frame(maxWidth: .infinity, minHeight: 200) }
    case .failed:
      VStack(alignment: .leading, spacing: 12) {
        Text("Couldn't load the boards.").font(.copyBold)
        Button("Try again") { Task { await search() } }.buttonStyle(.outline)
      }
    case .ready(let hasMore):
      if versus == nil && !hasMore {
        VStack(spacing: 12) {
          if boards.isEmpty && fins.isEmpty { Text(!query.sizes.isEmpty ? "Nothing that size." : typed.isEmpty ? "None of those yet." : "No “\(typed)” yet.").font(.copyBold) }
          Button("Not here? Add it") { app.sheet = .rate(nil) }.buttonStyle(.link).font(.copy)
        }
        .frame(maxWidth: .infinity)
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
