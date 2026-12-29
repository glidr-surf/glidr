import SwiftUI

@main
struct GlidrApp: App {
  @State private var app = AppModel()

  init() { Font.dressBars() }

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(app)
        .tint(.brand)
        .task { await app.enter() }
        .task(id: app.visibility) { await app.stock() }
        .onReceive(NotificationCenter.default.publisher(for: Backend.signedOut).receive(on: RunLoop.main)) { _ in
          Task { @MainActor in if await !Backend.shared.isSignedIn { app.leave() } }
        }
    }
  }
}

struct RootView: View {
  enum Tab: Hashable { case boards, rate, you }

  @Environment(AppModel.self) private var app
  @State private var tab = Tab.boards
  @State private var place = Place.boards
  @State private var boards = NavigationPath()
  @State private var mine = NavigationPath()

  var body: some View {
    @Bindable var app = app
    TabView(selection: $tab) {
      SwiftUI.Tab(value: .boards) { Pages(path: $boards) { HomeScreen(place: $place) } } label: { Label("Browse", image: tab == .boards ? .boardFull : .board) }
      SwiftUI.Tab(value: .rate) { Color.paper.ignoresSafeArea() } label: { Label("Rate", image: .star) }
      SwiftUI.Tab(value: .you) { Pages(path: $mine) { YouScreen() } } label: { Label("Quiver", image: tab == .you ? .userFull : .user) }
    }
    .id(app.visibility)
    .onChange(of: tab) { before, now in
      guard now == .rate else { return }
      tab = before
      app.sheet = .rate(nil)
    }
    .sheet(item: $app.sheet) { sheet in
      SheetView(sheet: sheet).environment(app).tint(.brand).modifier(AppAppearance())
    }
    .modifier(AppAppearance())
    .overlay(alignment: .bottom) { Toast(message: app.toast) }
    .onChange(of: app.member) { old, new in
      if case .surfer = old, new == .guest { (boards, mine) = (NavigationPath(), NavigationPath()) }
    }
    .onChange(of: app.destination) {
      guard let page = app.destination else { return }
      app.destination = nil
      if tab == .you { mine.append(page) } else { boards.append(page) }
    }
    .onOpenURL { url in
      app.sheet = nil
      if let place = Place(rawValue: url.lastPathComponent) {
        (tab, self.place, boards) = (.boards, place, NavigationPath())
      } else {
        app.destination = Page(url)
      }
    }
  }
}

enum Page: Hashable {
  case board(String), surfer(String), shaper(String), fin(String), compare(String, String)

  init?(_ url: URL) {
    let parts = url.pathComponents.filter { $0 != "/" }
    switch (parts.first, parts.dropFirst().first) {
    case ("board", let id?): self = .board(id)
    case ("surfer", let id?): self = .surfer(id)
    case ("shaper", let id?): self = .shaper(id)
    case ("fin", let id?): self = .fin(id)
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
    case .fin(let id): "fin/\(id)"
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
        case .fin(let id): FinScreen(id: id)
        case .compare(let left, let right): CompareScreen(left: left, right: right)
        }
      }
    }
    .scrollsBehindBar()
  }
}
