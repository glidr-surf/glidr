import SwiftUI

@main
struct GlidrApp: App {
  @State private var app = AppModel()

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(app)
        .tint(.ink)
        .task { await app.enter() }
        .task { await app.stock() }
    }
  }
}

struct RootView: View {
  enum Tab: Hashable { case boards, rate, you }

  @Environment(AppModel.self) private var app
  @State private var tab = Tab.boards
  @State private var boards = NavigationPath()
  @State private var mine = NavigationPath()

  var body: some View {
    @Bindable var app = app
    TabView(selection: $tab) {
      SwiftUI.Tab(value: .boards) { Pages(path: $boards) { BoardsScreen() } } label: { Label("Boards", image: tab == .boards ? .boardFull : .board) }
      SwiftUI.Tab(value: .rate) { Color.paper.ignoresSafeArea() } label: { Label("Rate", image: .star) }
      SwiftUI.Tab(value: .you) { Pages(path: $mine) { YouScreen() } } label: { Label("Your rack", image: tab == .you ? .userFull : .user) }
    }
    .onChange(of: tab) { before, now in
      guard now == .rate else { return }
      tab = before
      app.sheet = .rate(nil)
    }
    .sheet(item: $app.sheet) { sheet in
      SheetView(sheet: sheet).environment(app).tint(.ink)
    }
    .overlay(alignment: .bottom) { Toast(message: app.toast) }
    .onChange(of: app.destination) {
      guard let page = app.destination else { return }
      app.destination = nil
      if tab == .you { mine.append(page) } else { boards.append(page) }
    }
    .onOpenURL { url in
      app.sheet = nil
      app.destination = Page(url)
    }
  }
}

enum Page: Hashable {
  case board(String), surfer(String), shaper(String), shapers, fin(String), fins, compare(String, String)

  init?(_ url: URL) {
    let parts = url.pathComponents.filter { $0 != "/" }
    switch (parts.first, parts.dropFirst().first) {
    case ("board", let id?): self = .board(id)
    case ("surfer", let id?): self = .surfer(id)
    case ("shaper", let id?): self = .shaper(id)
    case ("shapers", nil): self = .shapers
    case ("fin", let id?): self = .fin(id)
    case ("fins", nil): self = .fins
    case ("compare", let pair?):
      let ids = pair.components(separatedBy: "-vs-")
      guard ids.count == 2 else { return nil }
      self = .compare(ids[0], ids[1])
    default: return nil
    }
  }

  var link: URL {
    let path = switch self {
    case .board(let id): "board/\(id)"
    case .surfer(let id): "surfer/\(id)"
    case .shaper(let id): "shaper/\(id)"
    case .shapers: "shapers"
    case .fin(let id): "fin/\(id)"
    case .fins: "fins"
    case .compare(let left, let right): "compare/\(left)-vs-\(right)"
    }
    return URL(string: "https://glidr.surf/\(path)")!
  }
}

struct Pages<Root: View>: View {
  @Binding var path: NavigationPath
  @ViewBuilder let root: Root

  var body: some View {
    NavigationStack(path: $path) {
      root.navigationDestination(for: Page.self) { page in
        switch page {
        case .board(let id): BoardScreen(id: id)
        case .surfer(let id): SurferScreen(id: id)
        case .shaper(let id): ShaperScreen(id: id)
        case .shapers: ShapersScreen()
        case .fin(let id): FinScreen(id: id)
        case .fins: FinsScreen()
        case .compare(let left, let right): CompareScreen(left: left, right: right)
        }
      }
    }
  }
}
