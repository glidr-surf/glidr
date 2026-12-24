import SwiftUI

struct SignInScreen: View {
  enum Reason { case post, welcome }
  private enum Step: Equatable { case email, code, finishing, unfinished }

  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  let reason: Reason
  let then: @MainActor (Surfer, _ isNew: Bool) async throws -> Void
  @State private var email = ""
  @State private var code = ""
  @State private var step = Step.email
  @State private var isBusy = false
  @State private var problem: String?
  @State private var newcomer: Newcomer?
  @FocusState private var focus: Step?

  private var address: String { email.trimmingCharacters(in: .whitespaces) }

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      switch step {
      case .email:
        Text("\(reason == .post ? "Where do we send the code to post it?" : "Pop your email in and we'll send a code.") No passwords, no faff.").font(.copy)
        Field("Email", text: $email, prompt: "you@example.com")
          .keyboardType(.emailAddress).textContentType(.emailAddress).textInputAutocapitalization(.never)
          .focused($focus, equals: .email).onAppear { focus = .email }.submitLabel(.send).onSubmit { Task { await send() } }.accessibilityIdentifier("email")
        if reason == .welcome { Text("New here? Same thing. We'll sort you a name.").font(.small).foregroundStyle(Color.mid) }
      case .code:
        Text("Six digits, sent to \(address).").font(.copy)
        TextField("Six digit code", text: $code, prompt: Text(verbatim: "")).font(.display(44)).kerning(12).multilineTextAlignment(.center)
          .keyboardType(.numberPad).textContentType(.oneTimeCode).focused($focus, equals: .code).onAppear { focus = .code }.disabled(isBusy)
          .frame(height: 72).modifier(Well()).accessibilityIdentifier("code")
        Button("Send it again") { Task { await send() } }.buttonStyle(.link).font(.copy)
      case .finishing: ProgressView().frame(maxWidth: .infinity, minHeight: 120)
      case .unfinished: Text("Signed you in, but the last bit didn't go through.").font(.copy)
      }
      if let problem { Text(problem).font(.small).foregroundStyle(Color.surfRed) }
      Spacer()
    }
    .foregroundStyle(Color.ink)
    .padding(20)
    .safeAreaInset(edge: .bottom) {
      if step == .email {
        Footer(problem: nil) { Button(isBusy ? "Sending" : "Send code") { Task { await send() } }.buttonStyle(.big).disabled(isBusy).accessibilityIdentifier("send-code") }
      } else if step == .unfinished {
        Footer(problem: nil) { Button("Try again") { Task { await finish() } }.buttonStyle(.big) }
      }
    }
    .navigationTitle(step == .code ? "Check your email" : reason == .post ? "Last thing" : "Welcome in")
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { if reason == .welcome { CloseButton() } }
    .background(Color.paper.ignoresSafeArea())
    .onChange(of: code) {
      code = String(code.filter(\.isNumber).prefix(6))
      if code.count == 6, !isBusy { Task { await check() } }
    }
  }

  private func send() async {
    guard address.wholeMatch(of: /\S+@\S+\.\S+/) != nil else { problem = "That email looks off."; return }
    (isBusy, problem) = (true, nil)
    do {
      try await Backend.shared.sendCode(to: address)
      (isBusy, step, code) = (false, .code, "")
    } catch { (isBusy, problem) = (false, "Couldn't send the code. Try again in a minute.") }
  }

  private func check() async {
    (isBusy, problem) = (true, nil)
    defer { isBusy = false }
    do { try await Backend.shared.signIn(email: address, code: code) } catch BackendError.unreachable {
      (code, problem) = ("", "Can't reach Glidr. Check your connection.")
      return
    } catch {
      (code, problem) = ("", "That code didn't work. Have another look.")
      return
    }
    await finish()
  }

  private func finish() async {
    step = .finishing
    if newcomer == nil { newcomer = await app.enter() }
    guard let newcomer else { step = .unfinished; return }
    do {
      if reason == .welcome { dismiss() }
      try await then(newcomer.surfer, newcomer.isNew)
    } catch { step = .unfinished }
  }
}
