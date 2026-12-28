import SwiftUI

struct FinsScreen: View {
  private struct Query: Equatable { var text = ""; var setup: String?; var changes = 0; var stock = 0 }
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
        Headline("Fins").padding(.top, 8)
        Text("Same board, different fins, different board.").font(.copy).foregroundStyle(Color.mid).padding(.top, 4).padding(.bottom, 12)
        PickRow(options: [nil] + Words.fins.filter { $0 != "FINLESS" }, name: "setup", picked: $query.setup, label: \.asSentence) {}
        ForEach(fins) { fin in FinLink(fin: fin).onAppear { if fin.id == fins.last?.id { more() } } }
        footer.padding(.top, 12)
      }
      .padding(.horizontal, 20)
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .searchable(text: $query.text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Fins or maker")
    .autocorrectionDisabled()
    .refreshable { await load() }
    .task(id: Query(text: typed, setup: query.setup, changes: app.changes, stock: app.restocked)) {
      await load()
    }
  }

  @ViewBuilder private var footer: some View {
    switch status {
    case .loading: if fins.isEmpty { ProgressView().frame(maxWidth: .infinity, minHeight: 200) }
    case .failed:
      Heading("Couldn't load the fins.")
      Button("Try again") { Task { await load() } }.buttonStyle(.small(.quiet)).padding(.top, 12)
    case .ready(let hasMore):
      if fins.isEmpty { Heading(typed.isEmpty ? "None of those yet." : "No “\(typed)” yet.") }
      if !hasMore { Button("Not here? Add them") { app.sheet = .rateFin(nil) }.buttonStyle(.link).accessibilityIdentifier("add-missing-fin") }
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
  let id: String

  var body: some View {
    Loading(key: id) { [id] in try await Glidr.finPage(id) } outline: {
      ScrollView {
        if let fin = app.shelf?.fin(id) {
          VStack(alignment: .leading, spacing: 0) {
            head(fin)
            Score(rating: fin.avgRating, count: fin.opinionCount, name: "fin-rating") {}
          }
          .foregroundStyle(Color.ink).padding(.horizontal, 20)
        }
        ProgressView().frame(maxWidth: .infinity, minHeight: 200)
      }
    } content: { page in
      ScrollView {
        VStack(alignment: .leading, spacing: 0) {
          head(page.fin)
          Score(rating: page.fin.avgRating, count: page.fin.opinionCount, name: "fin-rating") { mine(page) }
          Section("Boards they go in") {
            if page.boards.isEmpty {
              Text("None yet. Rate a board and pick these as your favourites in it.").font(.copy).foregroundStyle(Color.mid)
            } else {
              Rail(boards: page.boards)
            }
          }
          if !page.opinions.isEmpty {
            Section("Opinions") { VStack(spacing: 12) { ForEach(page.opinions) { FinOpinionCard(opinion: $0, fin: page.fin) } } }
          }
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
      }
      .toolbar { if page.fin.pending != true { ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .fin(id)) } } }
    }
    .navigationBarTitleDisplayMode(.inline)
  }

  private func head(_ fin: Fin) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      FinPicture(fin: fin, size: 240).frame(maxWidth: .infinity).padding(.vertical, 32)
        .background(Color.well, in: .rect(cornerRadius: .posterRadius)).padding(.top, 8).padding(.bottom, 20)
      Text(fin.maker).font(.copyStrong).foregroundStyle(Color.mid)
      Headline(fin.name)
      if fin.pending == true { PendingNotice().padding(.top, 8) }
      Text(specs(fin)).font(.small).foregroundStyle(Color.mid).padding(.top, 8)
      ProductCredit(maker: fin.maker, name: fin.name, source: fin.sourceUrl, pictured: fin.photo != nil).foregroundStyle(Color.mid)
    }
    .padding(.bottom, 24)
  }

  private func specs(_ fin: Fin) -> String {
    [fin.setups.map(\.asSentence).joined(separator: ", "), fin.systems.joined(separator: ", "), fin.sizes.isEmpty ? "" : "Sizes \(fin.sizes.joined(separator: ", "))"]
      .filter { !$0.isEmpty }.joined(separator: "\n")
  }

  @ViewBuilder private func mine(_ page: FinPage) -> some View {
    Rule()
    if let mine = page.opinions.first(where: \.isMine) {
      HStack {
        Text("You gave them \(plural(mine.rating, "star"))").font(.copyStrong)
        Spacer()
        Button("Edit") { app.sheet = .rateFin(page.fin.choice) }.buttonStyle(.link).accessibilityIdentifier("edit-fin")
      }
      .padding(.vertical, -8)
    } else {
      VStack(alignment: .leading, spacing: 0) {
        Text("Ridden them? Tap a star.").font(.copyStrong)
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
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 0) {
          NavigationLink(value: Page.surfer(opinion.userId)) { Text(opinion.username).font(.copyStrong) }
          let size = describeSize(height: opinion.height, weight: opinion.weight)
          if !size.isEmpty { Text(size).font(.small).foregroundStyle(Color.mid) }
        }
        Spacer()
        Stars(rating: Double(opinion.rating), size: .xs)
      }
      if let text = opinion.text { Text(text).font(.copy).lineSpacing(2) }
      if opinion.isMine {
        Button("Delete") { isDeleting = true }.buttonStyle(.link).foregroundStyle(Color.mid).padding(.bottom, -12).accessibilityIdentifier("delete-fin-opinion")
      } else {
        SafetyMenu(kind: .fin, id: opinion.id, authorId: opinion.userId, username: opinion.username)
      }
    }
    .card()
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
