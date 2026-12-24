import SwiftUI

struct Loading<Value: Sendable, Content: View>: View {
  private enum State { case loading, failed, missing, ready(Value) }

  @Environment(AppModel.self) private var app
  let key: String
  let load: @Sendable () async throws -> Value?
  @ViewBuilder let content: (Value) -> Content
  @SwiftUI.State private var state = State.loading
  @SwiftUI.State private var attempt = 0

  var body: some View {
    Group {
      switch state {
      case .loading: ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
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
    .task(id: "\(key) \(app.changes) \(app.surfer?.id ?? "") \(attempt)") { await run() }
    .refreshable { await run() }
  }

  private func run() async {
    do {
      let value = try await load()
      state = value.map(State.ready) ?? .missing
    } catch {
      if !Task.isCancelled, case .ready = state { return }
      if !Task.isCancelled { state = .failed }
    }
  }
}
