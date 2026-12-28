import SwiftUI

struct SheetView: View {
  let sheet: Sheet

  var body: some View {
    NavigationStack {
      switch sheet {
      case .rate(let board?, let stars, let opensFins): RateScreen(board: board, stars: stars, opensFins: opensFins)
      case .rate(nil, _, _): FindScreen()
      case .rateFin(let fin?, let stars): RateFinScreen(fin: fin, stars: stars, closes: true)
      case .rateFin(nil, _): FindFinScreen()
      case .compare(let board, let side): RivalScreen(board: board, side: side)
      case .signIn(let then): SignInScreen(reason: .welcome) { surfer, _ in try await then(surfer) }
      case .settings: SettingsScreen()
      case .report(let kind, let id, let author): ReportScreen(kind: kind, id: id, author: author)
      }
    }
    .presentationBackground(Color.paper)
    .presentationDragIndicator(.visible)
  }
}

struct CloseButton: ToolbarContent {
  @Environment(\.dismiss) private var dismiss

  var body: some ToolbarContent {
    ToolbarItem(placement: .topBarTrailing) {
      Button("Close", image: .close) { dismiss() }.accessibilityIdentifier("sheet-close")
    }
  }
}

struct BoardFinder<Head: View, Row: View, Foot: View>: View {
  var type: BoardKind?
  var without: String?
  @ViewBuilder let head: Head
  @ViewBuilder let row: (Board) -> Row
  @ViewBuilder let foot: (String) -> Foot
  @Environment(AppModel.self) private var app
  @State private var text = ""
  @State private var boards: [Board] = []
  @State private var hasFailed = false

  var body: some View {
    let typed = text.trimmingCharacters(in: .whitespaces)
    ScrollView {
      LazyVStack(alignment: .leading, spacing: 0) {
        head
        if hasFailed { Text("Couldn't load the boards. Try again in a sec.").font(.copy).padding(.vertical, 20) }
        ForEach(boards.filter { $0.id != without }) { row($0).accessibilityIdentifier("pick-\($0.id)") }
        foot(typed)
      }
      .buttonStyle(.plain)
      .padding(.horizontal, 20)
    }
    .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Board or shaper")
    .autocorrectionDisabled()
    .scrollDismissesKeyboard(.immediately)
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { CloseButton() }
    .task(id: typed) {
      if let known = app.shelf?.boards(search: typed, type: typed.isEmpty ? type : nil), !known.isEmpty || typed.isEmpty { boards = Array(known.prefix(Glidr.pageSize)); return }
      if !typed.isEmpty { try? await Task.sleep(for: .milliseconds(120)) }
      do {
        boards = try await Glidr.boards(search: typed, type: typed.isEmpty ? type : nil)
        hasFailed = false
      } catch where !Task.isCancelled { hasFailed = true } catch {}
    }
  }
}

private struct RivalScreen: View {
  @Environment(AppModel.self) private var app
  let board: Board
  let side: Int

  var body: some View {
    BoardFinder(type: board.type, without: board.id) {} row: { rival in
      Button {
        app.sheet = nil
        app.destination = side == 0 ? .compare(rival.id, board.id) : .compare(board.id, rival.id)
      } label: { BoardRow(board: rival) { EmptyView() } }
    } foot: { _ in }
    .navigationTitle("\(board.name) against what?")
  }
}

struct FindScreen: View {
  var body: some View {
    BoardFinder {
      NavigationLink { FindFinScreen(closes: false) } label: { Text("Rate fins instead").font(.smallStrong).foregroundStyle(Color.mid).frame(minHeight: 44).contentShape(.rect) }
        .accessibilityIdentifier("rate-fins")
    } row: { board in
      NavigationLink { RateScreen(board: board) } label: { BoardRow(board: board) { EmptyView() } }
    } foot: { typed in
      NavigationLink { AddBoardScreen(name: typed) } label: {
        Text(typed.isEmpty ? "Not here? Add it" : "Add “\(typed)”").font(.smallStrong).foregroundStyle(Color.ink).frame(minHeight: 64)
      }
      .accessibilityIdentifier("add-board")
    }
    .navigationTitle("What did you ride?")
  }
}
