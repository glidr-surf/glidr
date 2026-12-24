import SwiftUI

struct DoneScreen: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  let board: Board
  let draft: Draft
  let isNew: Bool
  @State private var me = EditedSurfer()
  @State private var count: Int?
  @State private var next: [Board] = []

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        HStack(alignment: .bottom, spacing: 20) {
          if case .new(let cutout) = draft.photo { BoardPicture(board, local: UIImage(data: cutout.png), height: 150) } else { BoardPicture(board, height: 150) }
          VStack(alignment: .leading, spacing: 8) {
            Text(board.name.uppercased()).font(.display(40)).tightLines(40)
            Stars(rating: Double(draft.rating), size: 22)
            if let count { Text("\(plural(count, "board")) on your rack. One step closer to the magic one. Probably.").font(.copy).foregroundStyle(Color.mid) }
          }
        }
        if isNew { Rule(); MeForm(surfer: me, nameLabel: "You're posting as") }
        if !next.isEmpty {
          Rule()
          Text("Ridden any of these?").font(.copyBold)
          VStack(spacing: 0) {
            ForEach(next) { other in
              BoardRow(board: other) {
                TapStars(size: 20, spacing: 12, name: "next-\(other.id)") { stars in Task { if await me.save(in: app) { app.sheet = .rate(other, stars: stars) } } }
              }
            }
          }
        }
      }
      .padding(20)
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .safeAreaInset(edge: .bottom) {
      Footer(problem: nil) {
        HStack(spacing: 10) {
          ShareLink("Share it", item: Page.board(board.id).link).buttonStyle(.outline)
          Button("Done") { Task { if await me.save(in: app) { app.sheet = nil } } }.buttonStyle(.big).accessibilityIdentifier("done")
        }
      }
    }
    .navigationTitle("Noted.").navigationBarTitleDisplayMode(.inline).navigationBarBackButtonHidden()
    .onAppear { me.edit(app.surfer) }
    .task {
      guard let id = app.surfer?.id else { return }
      async let page = Glidr.surferPage(id)
      async let popular = Glidr.nextBoards()
      count = try? await page?.rack.count
      next = (try? await popular) ?? []
    }
    .sensoryFeedback(.success, trigger: count)
  }
}
