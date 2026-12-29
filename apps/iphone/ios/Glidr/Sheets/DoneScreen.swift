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
          Group {
            if case .new(let cutout) = draft.photo { BoardPicture(board, local: UIImage(data: cutout.png), height: 150) }
            else { BoardPicture(board, height: 150) }
          }
          .frame(width: 100)
          VStack(alignment: .leading, spacing: 8) {
            Heading(board.name)
            Stars(rating: Double(draft.rating), size: .m)
            if let count { Text("\(plural(count, "board")) in your quiver. One step closer to the magic one. Probably.").font(.copy).foregroundStyle(Color.mid) }
          }
        }
        if board.pending == true { PendingNotice() }
        if isNew { MeForm(surfer: me, nameLabel: "You're posting as") }
        if !next.isEmpty {
          Text("Ridden any of these?").font(.copyStrong)
          VStack(spacing: 0) {
            ForEach(next) { other in
              BoardRow(board: other) {
                TapStars(size: .m, spacing: 12, name: "next-\(other.id)") { stars in Task { if await me.save(in: app) { app.sheet = .rate(other, stars: stars) } } }
              }
            }
          }
        }
      }
      .padding(20)
    }
    .submitLabel(.done)
    .scrollDismissesKeyboard(.immediately)
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .safeAreaInset(edge: .bottom) {
      Footer(problem: nil) {
        HStack(spacing: 12) {
          if board.pending != true { ShareButton(page: .board(board.id), title: "Share it").buttonStyle(.quiet) }
          Button("Done") { Task { if await me.save(in: app) { app.sheet = nil } } }.buttonStyle(.main).accessibilityIdentifier("done")
        }
      }
    }
    .navigationTitle("Noted.").navigationBarTitleDisplayMode(.inline).navigationBarBackButtonHidden()
    .onAppear { me.edit(app.surfer) }
    .task {
      guard let id = app.surfer?.id else { return }
      async let page = Glidr.surferPage(id)
      async let popular = Glidr.nextBoards()
      count = try? await page?.quiver.count
      next = (try? await popular) ?? []
    }
    .sensoryFeedback(.success, trigger: count)
  }
}
