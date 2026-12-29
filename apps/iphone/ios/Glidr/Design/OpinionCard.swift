import SwiftUI

struct OpinionCard: View {
  @Environment(AppModel.self) private var app
  let opinion: Opinion
  let board: Board
  var showsBoard = false
  @State private var isDeleting = false
  @State private var choice: Owned?

  private var owned: Owned { choice ?? opinion.owned ?? .now }

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 12) {
        if showsBoard {
          NavigationLink(value: Page.board(board.id)) { Text(board.name).font(.copyStrong).multilineTextAlignment(.leading) }
        } else {
          VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
              NavigationLink(value: Page.surfer(opinion.userId)) { Text(opinion.username).font(.copyStrong) }
              if opinion.isMySize {
                Text("Your size").font(.tinyStrong).foregroundStyle(Color.deep).padding(.horizontal, 8).padding(.vertical, 2).background(Color.surfYellow, in: .capsule)
              }
            }
            let size = describeSize(height: opinion.height, weight: opinion.weight)
            if !size.isEmpty { Text(size).font(.small).foregroundStyle(Color.mid) }
          }
        }
        Spacer()
        Stars(rating: Double(opinion.rating), size: .xs)
      }
      if opinion.text != nil || opinion.photo != nil {
        HStack(alignment: .top, spacing: 20) {
          Text(opinion.text ?? "").font(.copy).lineSpacing(2).frame(maxWidth: .infinity, alignment: .leading)
          if let photo = opinion.photo { BoardPicture(board, photo: photo.url, height: 132).frame(width: 88) }
        }
        .padding(.vertical, 4)
      }
      let details = self.details
      if !details.isEmpty { Text(details).font(.small).foregroundStyle(Color.mid) }
      if let fin = opinion.fin, let id = fin.id {
        NavigationLink(value: Page.fin(id)) { Text("\(fin.maker) \(fin.name)").font(.smallStrong).foregroundStyle(Color.mid) }
      }
      if opinion.isMine && showsBoard { Switch(Words.owned, name: "owned-\(opinion.id)", picked: Binding { owned } set: { move($0) }).padding(.top, 4) }
      HStack {
        if let again = opinion.scores["buy_again"] { Text(again == 1 ? "Would buy it again" : "Wouldn't buy it again").font(.small) }
        Spacer()
        if opinion.isMine {
          Menu {
            Button("Edit", image: .pencil) { app.sheet = .rate(board) }
            Button("Delete", image: .trash, role: .destructive) { isDeleting = true }
          } label: { Icon(.more, size: .m).frame(width: 44, height: 44).contentShape(.rect) }
            .accessibilityIdentifier("my-opinion")
            .accessibilityLabel("Edit or delete")
        } else {
          Votes(opinion: opinion)
          SafetyMenu(kind: .board, id: opinion.id, authorId: opinion.userId, username: opinion.username)
        }
      }
      .frame(minHeight: 44)
    }
    .foregroundStyle(Color.ink)
    .padding(.bottom, -8)
    .card()
    .confirmationDialog("Delete what you said about the \(board.name)?", isPresented: $isDeleting, titleVisibility: .visible) {
      Button("Delete it", role: .destructive) {
        Task {
          await app.asMember { _ in
            try await Glidr.deleteOpinion(opinion.id)
            app.refresh()
            app.say("Gone. Like it never happened.")
          }
        }
      }
    }
  }

  private func move(_ next: Owned) {
    Task {
      await app.asMember { _ in
        choice = next
        do { try await Glidr.setOwned(next, opinion.id) } catch { choice = nil; throw error }
        app.refresh()
      }
    }
  }

  private var details: String {
    let tags = opinion.tags
    let ridden = [tags["board_length"]?.first, tags["board_volume"]?.first].compactMap(\.self).joined(separator: ", ")
    let rest = ["wave_size", "fin_setup", "quiver_role"].flatMap { tags[$0] ?? [] }.map(\.asSentence)
    return ([ridden, opinion.construction ?? ""] + rest).filter { !$0.isEmpty }.joined(separator: " · ")
  }
}

private struct Votes: View {
  @Environment(AppModel.self) private var app
  let opinion: Opinion
  @State private var choice: Int?

  private var vote: Int { choice ?? opinion.myVote }

  var body: some View {
    HStack(spacing: 0) {
      button(1, vote == 1 ? .upFull : .up, "Helpful", id: "up")
      Text("\(opinion.votes - opinion.myVote + vote)").font(.copy).foregroundStyle(Color.mid).contentTransition(.numericText(value: Double(vote)))
      button(-1, vote == -1 ? .downFull : .down, "Not helpful", id: "down")
    }
    .padding(.trailing, -12)
    .sensoryFeedback(.impact(weight: .light), trigger: choice)
  }

  private func button(_ value: Int, _ icon: ImageResource, _ label: String, id: String) -> some View {
    Button {
      Task {
        await app.asMember { surfer in
          let (before, next) = (choice, vote == value ? 0 : value)
          withAnimation(.snappy) { choice = next }
          do { try await Glidr.vote(next, on: opinion.id, by: surfer.id) } catch { choice = before; throw error }
        }
      }
    } label: {
      Icon(icon, size: .s)
        .foregroundStyle(vote == value ? Color.surfRed : .mid).frame(width: 44, height: 44).contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityLabel(label)
    .accessibilityAddTraits(vote == value ? .isSelected : [])
    .accessibilityIdentifier("\(id)-\(opinion.id)")
  }
}
