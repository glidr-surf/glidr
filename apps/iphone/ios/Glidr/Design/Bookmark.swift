import SwiftUI

struct Bookmark: View {
  @Environment(AppModel.self) private var app
  let boardId: String
  let isWished: Bool
  @State private var choice: Bool?

  private var isOn: Bool { choice ?? isWished }

  var body: some View {
    Button(isOn ? "Take off your wishlist" : "Add to your wishlist", image: isOn ? .bookmarkFull : .bookmark, action: toggle)
      .accessibilityIdentifier("bookmark")
      .sensoryFeedback(.impact(weight: .light), trigger: choice) { $1 != nil }
      .onChange(of: isWished) { choice = nil }
  }

  private func toggle() {
    let next = !isOn
    Task {
      await app.asMember { surfer in
        let before = choice
        choice = next
        do { try await Glidr.setWished(next, boardId, by: surfer.id) } catch { choice = before; throw error }
        app.refresh()
        app.say(next ? "On your wishlist." : "Off your wishlist.")
      }
    }
  }
}
