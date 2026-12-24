import SwiftUI

struct BoardsScreen: View {
  private struct Query: Equatable { var text = ""; var type: BoardKind?; var order = BoardOrder.talked; var changes = 0 }
  private enum Status { case loading, failed, ready(hasMore: Bool) }

  @Environment(AppModel.self) private var app
  @State private var query = Query()
  @State private var position = ScrollPosition(edge: .top)
  @State private var boards: [Board] = []
  @State private var status = Status.loading
  @State private var shapers: [Shaper] = []
  @State private var pair: [Board] = []

  private var typed: String { query.text.trimmingCharacters(in: .whitespaces) }
  private var makers: [Shaper] { typed.isEmpty ? [] : shapers.filter { $0.name.localizedStandardContains(typed) } }
  private var versus: [String]? {
    typed.wholeMatch(of: /(.+?)\s+(?:vs?\.?|or)\s+(.+)/.ignoresCase()).map { [String($0.1), String($0.2)] }
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        if app.member == .guest && typed.isEmpty {
          Headline("It's the board,\nsilly.", size: 58)
          Text("What boards actually ride like, from the people riding them.").font(.copy).padding(.top, 8).padding(.bottom, 12)
        }
        kinds
        if pair.count == 2 {
          row(.compare(pair[0].id, pair[1].id)) {
            HStack(spacing: 6) { ForEach(pair) { BoardPicture($0, height: 60) } }.padding(.vertical, 12)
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
        Rack(slots: versus == nil ? boards.map { .init(board: $0) } : [], onEnd: more).padding(.top, 28)
        footer
      }
      .padding(.horizontal, 20)
    }
    .scrollPosition($position)
    .background(Color.paper.ignoresSafeArea())
    .searchable(text: $query.text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Board or shaper")
    .autocorrectionDisabled()
    .onChange(of: query) { position.scrollTo(edge: .top) }
    .onChange(of: typed.isEmpty) { if !typed.isEmpty { query.type = nil } }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .principal) { Text("GLIDR").font(.display(30)).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader) }
      ToolbarItem(placement: .topBarTrailing) {
        Menu {
          Picker("Order", selection: $query.order) { ForEach(BoardOrder.allCases, id: \.self) { Text($0.label) } }
        } label: { Label("Order", systemImage: "arrow.up.arrow.down") }
      }
    }
    .refreshable { await search() }
    .task(id: Query(text: typed, type: query.type, order: query.order, changes: app.changes)) {
      if !typed.isEmpty { try? await Task.sleep(for: .milliseconds(200)) }
      if !Task.isCancelled { await search() }
    }
    .task { shapers = (try? await Glidr.shapers()) ?? [] }
  }

  private var kinds: some View {
    ScrollView(.horizontal) {
      HStack(spacing: 22) {
        kind("All", nil)
        ForEach(BoardKind.allCases, id: \.self) { kind($0.rawValue.asSentence, $0) }
        Color.line.frame(width: 1, height: 24)
        NavigationLink(value: Page.shapers) { Text("Shapers").font(.copyMedium).foregroundStyle(Color.mid).frame(minHeight: 44) }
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
          if boards.isEmpty { Text(typed.isEmpty ? "None of those yet." : "No “\(typed)” yet.").font(.copyBold) }
          Button("Not here? Add it") { app.sheet = .rate(nil) }.buttonStyle(.link).font(.copy)
        }
        .frame(maxWidth: .infinity)
      }
    }
  }

  private func search() async {
    do {
      if let versus {
        async let left = Glidr.boards(search: versus[0], limit: 1)
        async let right = Glidr.boards(search: versus[1], limit: 1)
        let found = try await left + right
        pair = found.count == 2 && found[0].id != found[1].id ? found : []
      } else {
        pair = []
        boards = try await Glidr.boards(search: typed, type: query.type, order: query.order)
      }
      status = .ready(hasMore: boards.count == Glidr.pageSize)
    } catch where !Task.isCancelled { status = .failed } catch {}
  }

  private func more() {
    guard case .ready(hasMore: true) = status else { return }
    status = .loading
    Task {
      do {
        let page = try await Glidr.boards(search: typed, type: query.type, order: query.order, offset: boards.count)
        let known = Set(boards.map(\.id))
        boards += page.filter { !known.contains($0.id) }
        status = .ready(hasMore: page.count == Glidr.pageSize)
      } catch { status = .failed }
    }
  }
}
