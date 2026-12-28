import SwiftUI

struct ShapersScreen: View {
  @State private var text = ""

  private var typed: String { text.trimmingCharacters(in: .whitespaces) }

  var body: some View {
    Loading(key: "shapers") { try await Glidr.shapers() } content: { shapers in
      let found = typed.isEmpty ? shapers : shapers.filter { $0.name.localizedStandardContains(typed) }
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 0) {
          Headline("Shapers").padding(.top, 8)
          Text("\(shapers.count.grouped) of them. Missing one? Add their board and they're in.").font(.copy).foregroundStyle(Color.mid).padding(.top, 4).padding(.bottom, 12)
          if found.isEmpty { Heading("No “\(typed)” yet.") }
          ForEach(found) { shaper in
            NavigationLink(value: Page.shaper(shaper.id)) {
              HStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 0) {
                  Text(shaper.name).font(.copyStrong).lineLimit(1)
                  Text(plural(shaper.stats?.boardCount ?? 0, "board")).font(.small).foregroundStyle(Color.mid)
                }
                Spacer(minLength: 0)
                Icon(.forward, size: .xs).foregroundStyle(Color.faint)
              }
              .frame(minHeight: 72).contentShape(.rect)
              .underlined()
            }
          }
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
      }
    }
    .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Shaper")
    .autocorrectionDisabled()
  }
}

struct ShaperScreen: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    Loading(key: "\(id) \(app.restocked)") { [id, shelf = app.shelf] in
      async let shapers = Glidr.shapers()
      let theirs = if let shelf { shelf.boards(shaperId: id) } else { try await Glidr.boards(shaperId: id, limit: 300) }
      let all = try await shapers
      return all.first { $0.id == id }.map { ($0, theirs.sorted { $0.drawnLength < $1.drawnLength }) }
    } content: { shaper, boards in
      ScrollView {
        VStack(alignment: .leading, spacing: 0) {
          Headline(shaper.name).padding(.top, 8)
          Text(([shaper.location].compactMap(\.self) + numbers(shaper, boards.count)).joined(separator: " · ")).font(.small).foregroundStyle(Color.mid).padding(.top, 4)
          if let bio = shaper.bio { Text(bio).font(.copy).lineSpacing(2).padding(.top, 12) }
          Tiles(slots: boards.map { Slot(board: $0) }).padding(.vertical, 24)
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .shaper(id)) } }
  }

  private func numbers(_ shaper: Shaper, _ boards: Int) -> [String] {
    guard let stats = shaper.stats, stats.opinionCount > 0, let average = stats.avgRating else { return [plural(boards, "board")] }
    return [plural(boards, "board"), plural(stats.opinionCount, "opinion"), "\(average.oneDecimal) average"]
  }
}
