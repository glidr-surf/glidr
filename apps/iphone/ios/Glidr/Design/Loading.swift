import SwiftUI

struct Loading<Value: Sendable, Outline: View, Content: View>: View {
  private enum State { case loading, failed, missing, ready(Value) }

  @Environment(AppModel.self) private var app
  let key: String
  let load: @Sendable () async throws -> Value?
  @ViewBuilder let outline: Outline
  @ViewBuilder let content: (Value) -> Content
  @SwiftUI.State private var state = State.loading
  @SwiftUI.State private var attempt = 0
  @SwiftUI.State private var seen: Int?

  var body: some View {
    Group {
      switch state {
      case .loading: outline
      case .failed:
        ContentUnavailableView {
          Text("Couldn't load that.").font(.copyBold)
        } actions: {
          Button("Try again") { state = .loading; attempt += 1 }.buttonStyle(.outline)
        }
      case .missing: ContentUnavailableView { Text("That one went over the falls.").font(.copyBold) }
      case .ready(let value): content(value)
      }
    }
    .background(Color.paper.ignoresSafeArea())
    .task(id: "\(key) \(app.changes) \(app.surfer?.id ?? "") \(attempt)") { await run(seen ?? app.changes == app.changes ? .within(5) : .fresh); seen = app.changes }
    .refreshable { await run(.fresh) }
  }

  private func run(_ reads: Reads) async {
    if case .loading = state, let saved = try? await Reads.$now.withValue(.saved, operation: load) { state = .ready(saved) }
    do {
      let value = try await Reads.$now.withValue(reads, operation: load)
      state = value.map(State.ready) ?? .missing
    } catch {
      if !Task.isCancelled, case .ready = state { return }
      if !Task.isCancelled { state = .failed }
    }
  }
}

extension Loading where Outline == AnyView {
  init(key: String, load: @escaping @Sendable () async throws -> Value?, @ViewBuilder content: @escaping (Value) -> Content) {
    self.init(key: key, load: load, outline: { AnyView(ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)) }, content: content)
  }
}

struct Opens: ButtonStyle {
  let page: Page
  var lifts = false

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .offset(y: lifts && configuration.isPressed ? -6 : 0).animation(.snappy(duration: 0.2), value: configuration.isPressed)
      .onChange(of: configuration.isPressed) { if configuration.isPressed { page.getReady() } }
  }
}

extension Page {
  func getReady() {
    Task {
      try? await Reads.$now.withValue(.within(5)) {
        switch self {
        case .board(let id): _ = try await Glidr.boardPage(id)
        case .fin(let id): _ = try await Glidr.finPage(id)
        case .surfer(let id): _ = try await Glidr.surferPage(id)
        case .compare(let left, let right): _ = try await Glidr.comparison(left, right)
        case .shaper, .shapers, .fins: break
        }
      }
    }
  }
}
