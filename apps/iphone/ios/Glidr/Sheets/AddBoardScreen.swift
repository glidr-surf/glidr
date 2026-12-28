import SwiftUI

struct AddBoardScreen: View {
  private enum Step: Hashable { case signIn, rate(Board) }

  @Environment(AppModel.self) private var app
  @State var name: String
  @State private var maker = ""
  @State private var kind: BoardKind?
  @State private var shapers: [Shaper] = []
  @State private var matches: [Board] = []
  @State private var isSaving = false
  @State private var problem: String?
  @State private var step: Step?

  private var suggestions: [Shaper] {
    guard !maker.isEmpty, !shapers.contains(where: { $0.name.caseInsensitiveCompare(maker) == .orderedSame }) else { return [] }
    return Array(shapers.filter { $0.name.localizedStandardContains(maker) }.prefix(3))
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        HStack(alignment: .bottom, spacing: 24) {
          VStack(spacing: 12) {
            Field("Model", text: $name, prompt: "Flat Tracker").accessibilityIdentifier("new-model")
            Field("Shaper", text: $maker, prompt: "Christenson").accessibilityIdentifier("new-shaper")
          }
          BoardPicture(kind: kind ?? .short, height: 168)
        }
        if !suggestions.isEmpty { Picks(suggestions.map(\.name), isOn: { _ in false }, label: \.self) { maker = $0 } }
        if !matches.isEmpty {
          VStack(alignment: .leading, spacing: 8) {
            Text("Is it one of these?").font(.copyStrong)
            ForEach(matches) { board in
              Button { step = .rate(board) } label: { BoardRow(board: board) { Icon(.forward, size: .xs).foregroundStyle(Color.faint) } }
                .buttonStyle(.plain).accessibilityIdentifier("match-\(board.id)")
            }
          }
        }
        Ask("What kind?") { Picks(BoardKind.allCases.map(\.rawValue), isOn: { $0 == kind?.rawValue }) { kind = BoardKind(rawValue: $0) } }
      }
      .padding(20)
    }
    .submitLabel(.done)
    .scrollDismissesKeyboard(.immediately)
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .safeAreaInset(edge: .bottom) {
      Footer(problem: problem) {
        PendingNotice()
        Button(isSaving ? "Adding" : "Add it and rate it") { if app.surfer == nil { step = .signIn } else { Task { await add() } } }
          .buttonStyle(.main).disabled(name.isEmpty || maker.isEmpty || kind == nil || isSaving).accessibilityIdentifier("add-it")
      }
    }
    .navigationTitle("New board").navigationBarTitleDisplayMode(.inline)
    .task(id: "\(name) \(maker)") {
      let typed = name.trimmingCharacters(in: .whitespaces)
      try? await Task.sleep(for: .milliseconds(200))
      guard !Task.isCancelled else { return }
      let known = typed.count < 2 ? [] : app.shelf?.boards(search: "\(typed) \(maker)").prefix(3) ?? []
      let found = typed.count < 2 || !known.isEmpty ? Array(known) : try? await Glidr.boards(search: "\(typed) \(maker)", limit: 3)
      if !Task.isCancelled { matches = found ?? [] }
    }
    .task { shapers = (try? await Glidr.shapers()) ?? [] }
    .navigationDestination(item: $step) { step in
      switch step {
      case .signIn: SignInScreen(reason: .add) { _, _ in try await save() }
      case .rate(let board): RateScreen(board: board).navigationBarBackButtonHidden()
      }
    }
  }

  private func add() async {
    (isSaving, problem) = (true, nil)
    do { try await save() } catch { problem = feedback(error) }
    isSaving = false
  }

  private func save() async throws {
    let id = try await Glidr.addBoard(name: name, shaper: maker, type: kind!)
    guard let page = try await Glidr.boardPage(id) else { throw BackendError.notSaved }
    app.refresh()
    step = .rate(page.board)
  }
}
