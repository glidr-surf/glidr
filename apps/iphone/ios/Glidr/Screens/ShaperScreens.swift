import SwiftUI

struct ShapersScreen: View {
  var body: some View {
    Loading(key: "shapers") { try await Glidr.shapers() } content: { shapers in
      List(shapers) { shaper in
        NavigationLink(value: Page.shaper(shaper.id)) {
          HStack { Text(shaper.name).font(.copyBold); Spacer(); Text("\(shaper.stats?.boardCount ?? 0)").font(.copy).foregroundStyle(Color.mid) }.frame(minHeight: 40)
        }
        .listRowBackground(Color.clear)
        .listRowSeparatorTint(.line)
      }
      .listStyle(.plain)
      .scrollContentBackground(.hidden)
    }
    .navigationTitle("Shapers")
  }
}

struct ShaperScreen: View {
  let id: String

  var body: some View {
    Loading(key: id) { [id] in
      async let shapers = Glidr.shapers()
      async let boards = Glidr.boards(shaperId: id, order: .length, limit: 300)
      let (all, theirs) = try await (shapers, boards)
      return all.first { $0.id == id }.map { ($0, theirs.sorted { $0.drawnLength < $1.drawnLength }) }
    } content: { shaper, boards in
      ScrollView {
        VStack(alignment: .leading, spacing: 10) {
          Headline(shaper.name, size: 58)
          if let location = shaper.location { Text(location).font(.copy) }
          if let bio = shaper.bio { Text(bio).font(.copy).lineSpacing(4) }
          Text(numbers(shaper, boards.count)).font(.small).foregroundStyle(Color.mid)
          Rack(slots: boards.map { .init(board: $0) }).padding(.top, 28)
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareLink(item: Page.shaper(id).link) } }
  }

  private func numbers(_ shaper: Shaper, _ boards: Int) -> String {
    var parts = [plural(boards, "board")]
    if let stats = shaper.stats, stats.opinionCount > 0, let average = stats.avgRating {
      parts += [plural(stats.opinionCount, "opinion"), "\(average.oneDecimal) average"]
    }
    return parts.joined(separator: " · ")
  }
}
