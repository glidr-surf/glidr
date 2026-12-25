import SwiftUI

enum Sheet: Identifiable {
  case rate(Board?, stars: Int = 0, opensFins: Bool = false)
  case rateFin(FinChoice?, stars: Int = 0)
  case compare(with: Board, side: Int)
  case signIn(then: @MainActor (Surfer) async throws -> Void)
  case settings

  var id: String {
    switch self {
    case .rate(let board, _, _): "rate \(board?.id ?? "")"
    case .rateFin(let fin, _): "rate fin \(fin?.id ?? "")"
    case .compare(let board, let side): "compare \(board.id) \(side)"
    case .signIn: "sign in"
    case .settings: "settings"
    }
  }
}

@MainActor @Observable
final class AppModel {
  enum Member: Equatable {
    case restoring, guest, unreachable
    case surfer(Surfer)
  }

  private(set) var member = Member.restoring
  private(set) var changes = 0
  private(set) var toast: String?
  var sheet: Sheet?
  var destination: Page?
  @ObservationIgnored var drafts: [String: Draft] = [:]
  @ObservationIgnored private var toastTimer: Task<Void, Never>?

  var surfer: Surfer? {
    if case .surfer(let surfer) = member { surfer } else { nil }
  }

  @discardableResult
  func enter() async -> Newcomer? {
    guard await Backend.shared.isSignedIn else { member = .guest; return nil }
    do {
      let newcomer = try await Glidr.join()
      member = .surfer(newcomer.surfer)
      return newcomer
    } catch {
      if await !Backend.shared.isSignedIn { member = .guest } else if surfer == nil { member = .unreachable }
      return nil
    }
  }

  func signOut() async {
    await Backend.shared.signOut()
    member = .guest
    refresh()
  }

  func refresh() { changes += 1 }

  func say(_ message: String) {
    toast = message
    toastTimer?.cancel()
    toastTimer = Task {
      try? await Task.sleep(for: .seconds(2.4))
      if !Task.isCancelled { toast = nil }
    }
  }

  func asMember(_ action: @escaping @MainActor (Surfer) async throws -> Void) async {
    if member == .restoring || member == .unreachable { await enter() }
    switch member {
    case .surfer(let surfer):
      do { try await action(surfer) } catch { say("That didn't go through. Try again in a sec.") }
    case .guest: sheet = .signIn(then: action)
    case .restoring, .unreachable: say("Can't reach Glidr. Check your connection.")
    }
  }
}
