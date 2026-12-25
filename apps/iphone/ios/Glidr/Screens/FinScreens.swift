import SwiftUI

struct FinsScreen: View {
  private struct Query: Equatable { var text = ""; var setup: String?; var changes = 0; var stock: String? }
  private enum Status { case loading, failed, ready(hasMore: Bool) }

  @Environment(AppModel.self) private var app
  @State private var query = Query()
  @State private var fins: [Fin] = []
  @State private var all: [Fin] = []
  @State private var status = Status.loading

  private var typed: String { query.text.trimmingCharacters(in: .whitespaces) }

  var body: some View {
    ScrollView {
      LazyVStack(alignment: .leading, spacing: 0) {
        Text("Same board, different fins, different board. Rate the ones you've ridden.").font(.copy).padding(.bottom, 8)
        ScrollView(.horizontal) {
          HStack(spacing: 20) { ForEach([nil] + Words.fins.filter { $0 != "FINLESS" }, id: \.self) { tab($0) } }
        }
        .scrollIndicators(.hidden).scrollClipDisabled().padding(.bottom, 12)
        ForEach(fins) { fin in FinLink(fin: fin).onAppear { if fin.id == fins.last?.id { more() } } }
        footer.padding(.top, 12)
      }
      .padding(.horizontal, 20)
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .searchable(text: $query.text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Fins or maker")
    .autocorrectionDisabled()
    .navigationTitle("Fins")
    .refreshable { await load() }
    .task(id: Query(text: typed, setup: query.setup, changes: app.changes, stock: app.shelf?.version)) {
      await load()
    }
  }

  private func tab(_ setup: String?) -> some View {
    let isOn = query.setup == setup
    return Button { query.setup = setup } label: {
      Text(setup?.asSentence ?? "All").font(.copyMedium).foregroundStyle(isOn ? Color.ink : .mid).frame(minHeight: 44)
        .overlay(alignment: .bottom) { Color.ink.frame(height: .onLine).opacity(isOn ? 1 : 0) }
    }
    .accessibilityAddTraits(isOn ? .isSelected : [])
    .accessibilityIdentifier("setup-\(setup ?? "All")")
  }

  @ViewBuilder private var footer: some View {
    switch status {
    case .loading: if fins.isEmpty { ProgressView().frame(maxWidth: .infinity, minHeight: 200) }
    case .failed:
      Text("Couldn't load the fins.").font(.copyBold)
      Button("Try again") { Task { await load() } }.buttonStyle(.outline)
    case .ready(let hasMore):
      if fins.isEmpty { Text(typed.isEmpty ? "None of those yet." : "No “\(typed)” yet.").font(.copyBold) }
      if !hasMore { Button("Not here? Add them") { app.sheet = .rateFin(nil) }.buttonStyle(.link).font(.copy).accessibilityIdentifier("add-missing-fin") }
    }
  }

  private func load() async {
    if let known = app.shelf?.fins(search: typed, setup: query.setup), !known.isEmpty || typed.isEmpty {
      (all, fins, status) = (known, Array(known.prefix(Glidr.pageSize)), .ready(hasMore: known.count > Glidr.pageSize))
      return
    }
    all = []
    if !typed.isEmpty { try? await Task.sleep(for: .milliseconds(120)) }
    guard !Task.isCancelled else { return }
    do {
      fins = try await Glidr.fins(search: typed, setup: query.setup)
      status = .ready(hasMore: fins.count == Glidr.pageSize)
    } catch where !Task.isCancelled { status = .failed } catch {}
  }

  private func more() {
    guard case .ready(hasMore: true) = status else { return }
    if !all.isEmpty {
      fins = Array(all.prefix(fins.count + Glidr.pageSize))
      status = .ready(hasMore: fins.count < all.count)
      return
    }
    status = .loading
    Task {
      do {
        let page = try await Glidr.fins(search: typed, setup: query.setup, offset: fins.count)
        let known = Set(fins.map(\.id))
        fins += page.filter { !known.contains($0.id) }
        status = .ready(hasMore: page.count == Glidr.pageSize)
      } catch { status = .failed }
    }
  }
}

struct FinScreen: View {
  @Environment(AppModel.self) private var app
  @Environment(\.openURL) private var openURL
  let id: String

  var body: some View {
    Loading(key: id) { [id] in try await Glidr.finPage(id) } outline: {
      ScrollView {
        if let fin = app.shelf?.fin(id) {
          VStack(alignment: .leading, spacing: 0) {
            head(fin).padding(.bottom, 28)
            score(fin).padding(.bottom, 28)
          }
          .foregroundStyle(Color.ink).padding(.horizontal, 20)
        }
        ProgressView().frame(maxWidth: .infinity, minHeight: 200)
      }
    } content: { page in
      ScrollView {
        VStack(alignment: .leading, spacing: 0) {
          head(page.fin).padding(.bottom, 28)
          score(page.fin).padding(.bottom, 28)
          Section { mine(page) }
          Section("Boards they go in") {
            if page.boards.isEmpty {
              Text("Nobody's paired them up yet. Rate a board and pick these as your favourites in it.").font(.copy).foregroundStyle(Color.mid)
            } else {
              Rack(slots: page.boards.map { .init(board: $0) })
            }
          }
          if !page.opinions.isEmpty {
            Section("Opinions") { VStack(spacing: 0) { ForEach(page.opinions) { FinOpinionCard(opinion: $0, fin: page.fin) } } }
          }
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .fin(id)) } }
  }

  private func head(_ fin: Fin) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      FinPicture(fin: fin, size: 240).frame(maxWidth: .infinity).padding(.bottom, 20)
      Text(fin.maker).font(.copyMedium)
      Headline(fin.name)
      Text(specs(fin)).font(.small).padding(.top, 12)
      if let source = fin.sourceUrl.flatMap(URL.init(string:)) {
        Button(fin.photo == nil ? "See them at \(fin.maker)" : "Photo: \(fin.maker)") { openURL(source) }.buttonStyle(.link).font(.small)
      }
    }
  }

  private func specs(_ fin: Fin) -> String {
    [fin.setups.map(\.asSentence).joined(separator: ", "), fin.systems.joined(separator: ", "), fin.sizes.isEmpty ? "" : "Sizes \(fin.sizes.joined(separator: ", "))"]
      .filter { !$0.isEmpty }.joined(separator: "\n")
  }

  @ViewBuilder private func score(_ fin: Fin) -> some View {
    if let rating = fin.avgRating {
      HStack(spacing: 20) {
        Text(rating.oneDecimal).font(.display(.xxl)).accessibilityIdentifier("fin-rating")
        VStack(alignment: .leading, spacing: 4) {
          Stars(rating: rating, size: .m)
          Text(fin.opinionCount == 1 ? "One opinion so far" : plural(fin.opinionCount, "opinion")).font(.copy)
        }
      }
    } else {
      Text("Nobody's rated these yet.").font(.title)
    }
  }

  @ViewBuilder private func mine(_ page: FinPage) -> some View {
    if let mine = page.opinions.first(where: \.isMine) {
      HStack {
        Text("You gave them \(plural(mine.rating, "star"))").font(.copyBold)
        Spacer()
        Button("Edit") { app.sheet = .rateFin(page.fin.choice) }.buttonStyle(.outline).accessibilityIdentifier("edit-fin")
      }
    } else {
      VStack(alignment: .leading, spacing: 0) {
        Text("Ridden them? Tap a star.").font(.copyBold)
        TapStars { app.sheet = .rateFin(page.fin.choice, stars: $0) }
      }
    }
  }
}

private struct FinOpinionCard: View {
  @Environment(AppModel.self) private var app
  let opinion: FinOpinion
  let fin: Fin
  @State private var isDeleting = false

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack(alignment: .firstTextBaseline) {
        VStack(alignment: .leading, spacing: 2) {
          NavigationLink(value: Page.surfer(opinion.userId)) { Text(opinion.username).font(.copyBold) }
          let size = describeSize(height: opinion.height, weight: opinion.weight)
          if !size.isEmpty { Text(size).font(.small).foregroundStyle(Color.mid) }
        }
        Spacer()
        Stars(rating: Double(opinion.rating), size: .s)
      }
      if let text = opinion.text { Text(text).font(.copy).lineSpacing(4) }
      if opinion.isMine { Button("Delete") { isDeleting = true }.buttonStyle(.link).font(.small).foregroundStyle(Color.mid).accessibilityIdentifier("delete-fin-opinion") }
    }
    .padding(.vertical, 20)
    .frame(maxWidth: .infinity, alignment: .leading)
    .overlay(alignment: .top) { Rule() }
    .confirmationDialog("Delete what you said about the \(fin.name)?", isPresented: $isDeleting, titleVisibility: .visible) {
      Button("Delete it", role: .destructive) {
        Task {
          await app.asMember { _ in
            try await Glidr.deleteFinOpinion(opinion.id)
            app.refresh()
            app.say("Gone. Like it never happened.")
          }
        }
      }
    }
  }
}
