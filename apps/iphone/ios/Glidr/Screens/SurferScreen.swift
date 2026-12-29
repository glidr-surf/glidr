import SwiftUI

struct SurferScreen: View {
  private enum Part { case now, past, wishlist }

  @Environment(AppModel.self) private var app
  let id: String
  @State private var part = Part.now

  private var isMe: Bool { app.surfer?.id == id }

  var body: some View {
    Loading(key: id) { [id] in try await Glidr.surferPage(id) } content: { page in
      let now = isMe ? page.quiver.filter { $0.opinion.owned == .now } : [], past = isMe ? page.quiver.filter { $0.opinion.owned != .now } : []
      let shown = !isMe ? page.quiver : part == .now ? now : part == .past ? past : []
      ScrollView {
        VStack(alignment: .leading, spacing: 0) {
          header(page)
          if isMe {
            let slots = part == .wishlist ? page.wishlist.map { Slot(board: $0) } : shown.map { Slot(board: $0.board, opinion: $0.opinion) }.sorted { $0.board.drawnLength < $1.board.drawnLength }
            Switch([(.now, "Quiver \(now.count)"), (.past, "Past \(past.count)"), (.wishlist, "Wishlist \(page.wishlist.count)")], name: "quiver", picked: $part)
              .padding(.bottom, 24)
            if !slots.isEmpty { Tiles(slots: slots).padding(.bottom, 24) } else if part == .now && past.isEmpty { EmptyQuiver() } else { nothing }
          } else if shown.isEmpty {
            Text("No ratings yet").font(.copy)
          }
          if !shown.isEmpty { Heading(isMe ? "What you said" : "Public opinions").padding(.top, 8).padding(.bottom, 16) }
          VStack(spacing: 12) { ForEach(shown) { OpinionCard(opinion: $0.opinion, board: $0.board, showsBoard: true) } }
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20).padding(.bottom, 24)
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) { ShareButton(page: .surfer(id)) }
      if isMe { SettingsButton() }
    }
  }

  private var nothing: some View {
    let (title, how) = switch part {
    case .now: ("No boards right now", "Rate a board you own and it goes in here.")
    case .past: ("No past boards", "Boards you've sold or only tried go in here.")
    case .wishlist: ("No wishes yet", "Bookmark a board you want to try and it goes in here.")
    }
    return VStack(alignment: .leading, spacing: 4) {
      Text(title).font(.copyStrong)
      Text(how).font(.copy).foregroundStyle(Color.mid)
    }
    .padding(.vertical, 24)
  }

  private func header(_ page: SurferPage) -> some View {
    let surfer = isMe ? app.surfer ?? page.surfer : page.surfer, badges = isMe ? page.badges : page.badges.filter(\.isEarned)
    return VStack(alignment: .leading, spacing: 12) {
      HStack(spacing: 16) {
        VStack(alignment: .leading, spacing: 4) {
          Headline(surfer.username)
          Text([plural(page.quiver.count, "board"), "\(page.magic) magic", describeSize(height: surfer.height, weight: surfer.weight)].filter { !$0.isEmpty }.joined(separator: " · "))
            .font(.small).foregroundStyle(Color.mid)
        }
        if !isMe {
          Spacer(minLength: 0)
          Button(page.isFollowed ? "Following" : "Follow") {
            Task {
              await app.asMember { me in
                guard me.id != id else { return }
                try await Glidr.setFollowing(!page.isFollowed, id, by: me.id)
                app.refresh()
              }
            }
          }
          .buttonStyle(.small(page.isFollowed ? .quiet : .main)).accessibilityIdentifier("follow")
          SafetyMenu(kind: .surfer, id: id, authorId: id, username: surfer.username)
        }
      }
      if !badges.isEmpty { Badges(badges: badges) }
    }
    .padding(.top, 8).padding(.bottom, 24)
  }
}

struct YouScreen: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    switch app.member {
    case .surfer(let surfer): SurferScreen(id: surfer.id)
    case .restoring: ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.paper)
    case .unreachable:
      ContentUnavailableView { Text("Can't reach Glidr.").font(.copyStrong) } actions: {
        Button("Try again") { Task { await app.enter() } }.buttonStyle(.small(.quiet))
      }
      .background(Color.paper.ignoresSafeArea())
    case .guest: GuestQuiver()
    }
  }
}

private struct SettingsButton: ToolbarContent {
  @Environment(AppModel.self) private var app

  var body: some ToolbarContent {
    ToolbarItem(placement: .topBarTrailing) {
      Button("Settings", image: .gear) { app.sheet = .settings }.accessibilityIdentifier(app.surfer == nil ? "guest-settings" : "settings")
    }
  }
}

private struct GuestQuiver: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        EmptyQuiver()
        Button("Been here before? Sign in") { app.sheet = .signIn { _ in app.refresh() } }.buttonStyle(.link).accessibilityIdentifier("sign-in")
        Ownership().multilineTextAlignment(.center).padding(.top, 32)
        CommunityLinks()
      }
      .foregroundStyle(Color.ink)
      .padding(20)
    }
    .background(Color.paper.ignoresSafeArea())
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { SettingsButton() }
  }
}

private struct EmptyQuiver: View {
  private static let ghosts: [(kind: BoardKind, height: CGFloat)] = [(.fish, 104), (.mid, 132), (.log, 172)]
  @Environment(AppModel.self) private var app

  var body: some View {
    VStack(spacing: 0) {
      HStack(alignment: .bottom, spacing: 32) {
        ForEach(Self.ghosts, id: \.kind) { kind, height in BoardPicture(kind: kind, height: height).opacity(0.35) }
      }
      .padding(.vertical, 24)
      Heading("Your quiver is empty")
      Text("Every board you rate goes in here. Got it, sold it or just tried it.").font(.copy).foregroundStyle(Color.mid).multilineTextAlignment(.center)
        .padding(.top, 4).padding(.bottom, 20)
      Button("Rate your first board") { app.sheet = .rate(nil) }.buttonStyle(.main).accessibilityIdentifier("rate-first")
    }
    .padding(24)
    .background(Color.well, in: .rect(cornerRadius: .posterRadius))
  }
}
