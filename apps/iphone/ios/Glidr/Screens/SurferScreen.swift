import SwiftUI

struct SurferScreen: View {
  @Environment(AppModel.self) private var app
  let id: String

  private var isMe: Bool { app.surfer?.id == id }

  var body: some View {
    Loading(key: id) { [id] in try await Glidr.surferPage(id) } content: { page in
      ScrollView {
        VStack(alignment: .leading, spacing: 0) {
          header(page)
          if page.rack.isEmpty {
            if isMe { EmptyShelf() } else { Text("Nothing on the rack yet. Probably still waxing up.").font(.copy) }
          }
          Rack(slots: page.rack.map { .init(board: $0.board, opinion: $0.opinion) }.sorted { $0.board.drawnLength < $1.board.drawnLength })
          ForEach(page.rack) { OpinionCard(opinion: $0.opinion, board: $0.board, showsBoard: true) }
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .surfer(id)) }
      if isMe {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Settings", image: .gear) { app.sheet = .settings }.accessibilityIdentifier("settings")
        }
      }
    }
  }

  private func header(_ page: SurferPage) -> some View {
    let surfer = page.surfer, badges = isMe ? page.badges : page.badges.filter(\.isEarned)
    return VStack(alignment: .leading, spacing: 8) {
      Headline(surfer.username)
      Text([plural(page.rack.count, "board"), "\(page.magic) magic", describeSize(height: surfer.height, weight: surfer.weight)].filter { !$0.isEmpty }.joined(separator: " · ")).font(.copy)
      if !isMe {
        Button(page.isFollowed ? "Following" : "Follow") {
          Task {
            await app.asMember { me in
              guard me.id != id else { return }
              try await Glidr.setFollowing(!page.isFollowed, id, by: me.id)
              app.refresh()
            }
          }
        }
        .buttonStyle(.outline).padding(.top, 12).accessibilityIdentifier("follow")
      }
      if !badges.isEmpty { Badges(badges: badges).padding(.top, 20) }
    }
    .padding(.bottom, 40)
  }
}

struct YouScreen: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    switch app.member {
    case .surfer(let surfer): SurferScreen(id: surfer.id)
    case .restoring: ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.paper)
    case .unreachable:
      ContentUnavailableView { Text("Can't reach Glidr.").font(.copyBold) } actions: {
        Button("Try again") { Task { await app.enter() } }.buttonStyle(.outline)
      }
      .background(Color.paper.ignoresSafeArea())
    case .guest: EmptyRack()
    }
  }
}

private struct EmptyRack: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        Headline("Your rack\nis empty")
        Text("Every board you rate goes on here.").font(.copy).padding(.top, 8).padding(.bottom, 28)
        EmptyShelf()
        Button("Been here before? Sign in") { app.sheet = .signIn { _ in app.refresh() } }
          .buttonStyle(.link).font(.copy).frame(maxWidth: .infinity).padding(.top, 12).accessibilityIdentifier("sign-in")
      }
      .foregroundStyle(Color.ink)
      .padding(.horizontal, 20)
    }
    .background(Color.paper.ignoresSafeArea())
    .navigationBarTitleDisplayMode(.inline)
  }
}

private struct EmptyShelf: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    VStack(spacing: 0) {
      HStack(alignment: .bottom) {
        ForEach([BoardKind.fish, .mid, .log], id: \.self) { kind in
          BoardPicture(kind: kind, height: kind.typicalLength * 1.95).opacity(0.22).frame(maxWidth: .infinity)
        }
      }
      Color.ink.frame(height: .inkLine)
      Button("Rate your first board") { app.sheet = .rate(nil) }.buttonStyle(.big).padding(.top, 28).accessibilityIdentifier("rate-first")
    }
  }
}
