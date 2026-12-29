import SwiftUI

struct PickFinScreen: View {
  let title: String
  var closes = false
  let pick: (FinChoice) -> Void
  @Environment(AppModel.self) private var app
  @State private var text = ""
  @State private var fins: [Fin] = []
  @State private var hasFailed = false

  private var typed: String { text.trimmingCharacters(in: .whitespaces) }

  var body: some View {
    ScrollView {
      LazyVStack(alignment: .leading, spacing: 0) {
        if hasFailed { Text("Couldn't load the fins. Try again in a sec.").font(.copy).padding(.vertical, 20) }
        ForEach(fins) { fin in Button { pick(fin.choice) } label: { FinRow(fin: fin) }.accessibilityIdentifier("pick-fin-\(fin.id)") }
        if fins.count == Glidr.pageSize && typed.isEmpty { Text("Type a name to find the rest.").font(.copy).foregroundStyle(Color.mid).padding(.vertical, 12) }
        NavigationLink { AddFinScreen(name: typed, pick: pick) } label: {
          Text(typed.isEmpty ? "Not here? Add them" : "Add “\(typed)”").font(.smallStrong).frame(minHeight: 64)
        }
        .accessibilityIdentifier("add-fin")
      }
      .buttonStyle(.plain)
      .padding(.horizontal, 20)
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Fins or maker")
    .autocorrectionDisabled()
    .scrollDismissesKeyboard(.immediately)
    .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    .toolbar { if closes { CloseButton() } }
    .task(id: typed) {
      if let known = app.shelf?.fins(search: typed), !known.isEmpty || typed.isEmpty { fins = Array(known.prefix(Glidr.pageSize)); return }
      if !typed.isEmpty { try? await Task.sleep(for: .milliseconds(120)) }
      do { (fins, hasFailed) = (try await Glidr.fins(search: typed), false) } catch where !Task.isCancelled { hasFailed = true } catch {}
    }
  }
}

private struct AddFinScreen: View {
  @State var name: String
  @State private var maker = ""
  let pick: (FinChoice) -> Void

  private var choice: FinChoice { FinChoice(id: nil, maker: maker.trimmingCharacters(in: .whitespaces), name: name.trimmingCharacters(in: .whitespaces)) }

  var body: some View {
    ScrollView {
      VStack(spacing: 12) {
        Field("Model", text: $name, prompt: "Performer").accessibilityIdentifier("new-fin")
        Field("Maker", text: $maker, prompt: "FCS").accessibilityIdentifier("new-fin-maker")
      }
      .padding(20)
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .safeAreaInset(edge: .bottom) {
      Footer(problem: nil) {
        PendingNotice()
        Button("Use them") { pick(choice) }.buttonStyle(.main).disabled(choice.maker.isEmpty || choice.name.isEmpty).accessibilityIdentifier("use-fin")
      }
    }
    .navigationTitle("New fins").navigationBarTitleDisplayMode(.inline)
  }
}

struct FindFinScreen: View {
  var closes = true
  @State private var choice: FinChoice?

  var body: some View {
    PickFinScreen(title: "Which fins?", closes: closes) { choice = $0 }
      .navigationDestination(item: $choice) { RateFinScreen(fin: $0) }
  }
}

struct RateFinScreen: View {
  private enum Status: Equatable {
    case loading, missing, open, posting, failed(String)
    var problem: String? { if case .failed(let reason) = self { reason } else { nil } }
  }

  @Environment(AppModel.self) private var app
  let fin: FinChoice
  var stars = 0
  var closes = false
  @State private var rating = 0
  @State private var text = ""
  @State private var status = Status.loading
  @State private var isEdit = false
  @State private var isSigningIn = false
  @FocusState private var writing: Bool

  private var words: String? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
  }

  var body: some View {
    Group {
      switch status {
      case .loading: ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      case .missing:
        ContentUnavailableView { Text("Couldn't load those fins.").font(.copyStrong) } actions: { Button("Try again") { Task { await load() } }.buttonStyle(.small(.quiet)) }
      case .open, .posting, .failed: form
      }
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .navigationTitle("\(fin.maker) \(fin.name)").navigationBarTitleDisplayMode(.inline)
    .toolbar { if closes { CloseButton() } }
    .task { if status == .loading { await load() } }
    .navigationDestination(isPresented: $isSigningIn) {
      SignInScreen(reason: .post) { surfer, _ in try await save(as: surfer, keepText: true) }
    }
  }

  private var form: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        VStack(alignment: .leading, spacing: 4) {
          TapStars(rating: rating, size: .xl, spacing: 20, name: "fin-star") { rating = $0 }
          Text(Words.finQuips[rating]).font(.copy).foregroundStyle(Color.mid)
        }
        PostingNotice(pending: fin.id == nil || fin.pending == true)
        Ask("Go on then") {
          TextField("Your opinion", text: $text, prompt: Text("Hold, drive, or just a nice colour?").foregroundStyle(Color.mid), axis: .vertical)
            .font(.copy).lineLimit(3...8).padding(.horizontal, 16).padding(.vertical, 12).modifier(Well()).accessibilityIdentifier("fin-text")
            .focused($writing)
            .onChange(of: text) { if text.count > 500 { text = String(text.prefix(500)) } }
        }
      }
      .padding(20)
    }
    .scrollDismissesKeyboard(.interactively)
    .safeAreaInset(edge: .bottom) {
      Footer(problem: status.problem) {
        if writing {
          Button("Done") { writing = false }.buttonStyle(.main).accessibilityIdentifier("finish-writing")
        } else {
          Button(status == .posting ? "Posting" : isEdit ? "Save changes" : "Post it") { Task { await post() } }
            .buttonStyle(.main).disabled(rating == 0 || status == .posting).accessibilityIdentifier("post-fin")
        }
      }
    }
  }

  private func load() async {
    status = .loading
    if app.member == .restoring || app.member == .unreachable { await app.enter() }
    guard app.member != .unreachable else { status = .missing; return }
    do {
      let mine = if let id = fin.id, app.surfer != nil { try await Reads.$now.withValue(.within(60)) { try await Glidr.finPage(id) }?.opinions.first(where: \.isMine) } else { FinOpinion?.none }
      (rating, text, isEdit, status) = (stars > 0 ? stars : mine?.rating ?? 0, mine?.text ?? "", mine != nil, .open)
    } catch { status = .missing }
  }

  private func post() async {
    guard let surfer = app.surfer else { isSigningIn = true; return }
    status = .posting
    do {
      try await Backend.$account.withValue(surfer.id) { try await save(as: surfer, keepText: false) }
    } catch { status = .failed(feedback(error)) }
  }

  private func save(as surfer: Surfer, keepText: Bool) async throws {
    let id = if let id = fin.id { id } else { try await Glidr.addFin(fin) }
    try await Glidr.rateFin(id, by: surfer.id, rating: rating, text: words, keepText: keepText)
    app.refresh()
    app.sheet = nil
    app.say("Noted.")
  }
}
