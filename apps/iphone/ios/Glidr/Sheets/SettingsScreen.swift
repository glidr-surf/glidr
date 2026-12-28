import SwiftUI

struct MeForm: View {
  @Bindable var surfer: EditedSurfer
  let nameLabel: String

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Field(nameLabel, text: $surfer.username).textInputAutocapitalization(.never).accessibilityIdentifier("my-name")
      if let problem = surfer.problem { Text(problem).font(.small).foregroundStyle(Color.surfRed) }
      HStack(spacing: 12) {
        Field("Height", text: $surfer.height, prompt: "5'10\" or 178 cm").accessibilityIdentifier("my-height")
        Field("Weight", text: $surfer.weight, prompt: "165 lbs or 75 kg").accessibilityIdentifier("my-weight")
      }
      Text("Size is optional. It puts opinions from surfers your size first.").font(.small).foregroundStyle(Color.mid)
    }
  }
}

@MainActor @Observable
final class EditedSurfer {
  private var original: Surfer?
  var username = ""
  var height = ""
  var weight = ""
  var problem: String?

  func edit(_ surfer: Surfer?) {
    guard let surfer, original == nil else { return }
    original = surfer
    (username, height, weight) = (surfer.username, surfer.height ?? "", surfer.weight ?? "")
  }

  func save(in app: AppModel) async -> Bool {
    let name = username.trimmingCharacters(in: .whitespaces)
    guard let original, !name.isEmpty else { return false }
    if (name, height, weight) == (original.username, original.height ?? "", original.weight ?? "") { return true }
    do {
      try await Glidr.update(original.id, username: name, height: height, weight: weight)
      await app.enter()
      app.refresh()
      return true
    } catch BackendError.refused(_, "23505") { problem = "Someone's already got that one." } catch { problem = "Couldn't save that. Try again in a sec." }
    return false
  }
}

struct SettingsScreen: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var me = EditedSurfer()
  @State private var isLeaving = false
  @State private var isBusy = false

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        MeForm(surfer: me, nameLabel: "Name")
        VStack(alignment: .leading, spacing: 0) {
          Button("Sign out") { dismiss(); Task { await app.signOut() } }.buttonStyle(.link)
          Button("Delete my account") { isLeaving = true }.buttonStyle(.link).foregroundStyle(Color.surfRed).accessibilityIdentifier("delete-account")
        }
        Ownership()
      }
      .padding(20)
    }
    .foregroundStyle(Color.ink)
    .safeAreaInset(edge: .bottom) {
      Footer(problem: nil) {
        Button(isBusy ? "Saving" : "Save") {
          Task { isBusy = true; if await me.save(in: app) { dismiss() }; isBusy = false }
        }.buttonStyle(.main).disabled(isBusy).accessibilityIdentifier("save-me")
      }
    }
    .navigationTitle("Settings").navigationBarTitleDisplayMode(.inline)
    .toolbar { CloseButton() }
    .onAppear { me.edit(app.surfer) }
    .confirmationDialog("Your opinions, photos and votes go for good. No undo.", isPresented: $isLeaving, titleVisibility: .visible) {
      Button("Delete it all", role: .destructive) {
        Task {
          await app.asMember { surfer in
            try await Glidr.deleteAccount(surfer.id)
            await app.signOut()
            dismiss()
            app.say("Gone. Like it never happened.")
          }
        }
      }
    }
  }
}
