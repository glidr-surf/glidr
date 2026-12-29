import SwiftUI

struct MeForm: View {
  @Bindable var surfer: EditedSurfer
  let nameLabel: String

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Field(nameLabel, text: $surfer.username).textInputAutocapitalization(.never).accessibilityIdentifier("my-name")
      if let problem = surfer.problem { Text(problem).font(.small).foregroundStyle(Color.surfRed) }
      Text("Use a name or pseudonym. It appears on your public profile and opinions.").font(.small).foregroundStyle(Color.mid)
      HStack(spacing: 12) {
        Field("Height", text: $surfer.height, prompt: "5'10\" or 178 cm").accessibilityIdentifier("my-height")
        Field("Weight", text: $surfer.weight, prompt: "165 lbs or 75 kg").accessibilityIdentifier("my-weight")
      }
      Text("Size is optional. Glidr can put opinions from surfers your size first without showing your exact measurements.").font(.small).foregroundStyle(Color.mid)
      Toggle("Show my exact height and weight publicly", isOn: $surfer.shareSize)
        .font(.copyStrong).frame(minHeight: 44).accessibilityIdentifier("share-size")
    }
  }
}

@MainActor @Observable
final class EditedSurfer {
  private var original: Surfer?
  var username = ""
  var height = ""
  var weight = ""
  var shareSize = false
  var problem: String?

  func edit(_ surfer: Surfer?) {
    guard let surfer, original == nil else { return }
    original = surfer
    (username, height, weight) = (surfer.username, surfer.height ?? "", surfer.weight ?? "")
    shareSize = surfer.shareSize == true
  }

  func save(in app: AppModel) async -> Bool {
    let name = username.trimmingCharacters(in: .whitespaces)
    guard let original, !name.isEmpty else { problem = "Choose a name or pseudonym."; return false }
    if (name, height, weight, shareSize) == (original.username, original.height ?? "", original.weight ?? "", original.shareSize == true) { return true }
    do {
      try await Glidr.update(original.id, username: name, height: height, weight: weight, shareSize: shareSize)
      app.updatedProfile(Surfer(id: original.id, username: name, height: height, weight: weight, shareSize: shareSize))
      app.refresh()
      return true
    } catch BackendError.refused(_, "23505") { problem = "Someone's already got that one." } catch { problem = feedback(error, otherwise: "Couldn't save that. Try again in a sec.") }
    return false
  }
}

struct SettingsScreen: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @AppStorage("appearance") private var appearance = Appearance.system
  @State private var me = EditedSurfer()
  private enum Action { case idle, saving, exporting, sharing(PersonalZIP), confirmDeletion, deleting, failed(String) }
  @State private var action = Action.idle

  private var exporting: Bool { if case .exporting = action { true } else { false } }
  private var saving: Bool { if case .saving = action { true } else { false } }
  private var deleting: Bool { if case .deleting = action { true } else { false } }
  private var problem: String? { if case .failed(let reason) = action { reason } else { nil } }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        Ask("Appearance") {
          Switch([(.system, "System"), (.light, "Light"), (.dark, "Dark")], name: "appearance", picked: $appearance)
        }
        if app.surfer != nil {
          MeForm(surfer: me, nameLabel: "Display name")
          Ask("Account") {
            NavigationLink("Blocked surfers") { BlockedScreen() }.buttonStyle(.link).accessibilityIdentifier("blocked-surfers")
            Button(exporting ? "Preparing ZIP" : "Export my data") { action = .exporting }.buttonStyle(.link).accessibilityIdentifier("export-account")
            Button("Sign out") { Task { await app.signOut() } }.buttonStyle(.link)
            Button(deleting ? "Deleting" : "Delete my account") { action = .confirmDeletion }.buttonStyle(.link).foregroundStyle(Color.surfRed).accessibilityIdentifier("delete-account")
          }
          CommunityLinks()
          Ownership()
        }
      }
      .padding(20)
    }
    .foregroundStyle(Color.ink)
    .safeAreaInset(edge: .bottom) {
      if app.surfer != nil {
        Footer(problem: problem) {
          Button(saving ? "Saving" : "Save") {
            Task { action = .saving; if await me.save(in: app) { dismiss() }; action = .idle }
          }.buttonStyle(.main).accessibilityIdentifier("save-me")
        }
      }
    }
    .disabled(saving || deleting || exporting)
    .interactiveDismissDisabled(deleting)
    .presentationDetents(app.surfer == nil ? [.height(200)] : [.large])
    .navigationTitle("Settings").navigationBarTitleDisplayMode(.inline)
    .toolbar { CloseButton() }
    .onAppear { me.edit(app.surfer) }
    .task(id: exporting) {
      guard exporting, let id = app.surfer?.id else { return }
      do {
        let zip = PersonalZIP(try await Backend.$account.withValue(id) { try await Glidr.exportAccount() })
        guard !Task.isCancelled else { return }
        action = .sharing(zip)
      } catch where !Task.isCancelled { action = .failed(feedback(error, otherwise: "Couldn't prepare your ZIP. Try again.")) } catch {}
    }
    .sheet(item: Binding { if case .sharing(let zip) = action { zip } else { nil as PersonalZIP? } } set: { _ in action = .idle }) { zip in
      ShareZIP(zip: zip) { action = .idle }.modifier(AppAppearance())
    }
    .confirmationDialog("Your opinions, photos and votes go for good. No undo.", isPresented: Binding {
      if case .confirmDeletion = action { true } else { false }
    } set: { if !$0, case .confirmDeletion = action { action = .idle } }, titleVisibility: .visible) {
      Button("Delete it all", role: .destructive) {
        Task {
          action = .deleting
          do {
            guard let id = app.surfer?.id else { return }
            try await Backend.$account.withValue(id) { try await Glidr.eraseAccount() }
            if app.surfer?.id == id { app.leave() }
            app.say("Account deleted.")
          } catch { action = .failed(feedback(error, otherwise: "Couldn't finish deleting your account. Try again.")) }
        }
      }
    }
  }
}
