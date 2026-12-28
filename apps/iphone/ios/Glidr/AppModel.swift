import SwiftUI

enum Sheet: Identifiable {
  case rate(Board?, stars: Int = 0, opensFins: Bool = false)
  case rateFin(FinChoice?, stars: Int = 0)
  case compare(with: Board, side: Int)
  case signIn(then: @MainActor (Surfer) async throws -> Void)
  case settings
  case report(Glidr.ReportKind, id: String, author: String)

  var id: String {
    switch self {
    case .rate(let board, _, _): "rate \(board?.id ?? "")"
    case .rateFin(let fin, _): "rate fin \(fin?.id ?? "")"
    case .compare(let board, let side): "compare \(board.id) \(side)"
    case .signIn: "sign in"
    case .settings: "settings"
    case .report(let kind, let id, _): "report \(kind.rawValue) \(id)"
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
  private(set) var visibility = 0
  private(set) var shelf: Shelf?
  private(set) var restocked = 0
  private(set) var changes = 0
  private(set) var toast: String?
  var sheet: Sheet?
  var destination: Page?
  @ObservationIgnored var drafts: [String: Draft] = [:]
  @ObservationIgnored private var toastTimer: Task<Void, Never>?
  @ObservationIgnored private var stockRequest = 0

  var surfer: Surfer? {
    if case .surfer(let surfer) = member { surfer } else { nil }
  }

  @discardableResult
  func enter() async -> Newcomer? {
    guard await Backend.shared.isSignedIn else { leave(); return nil }
    do {
      let newcomer = try await Glidr.join()
      if surfer?.id != newcomer.id { resetVisibility() }
      member = .surfer(newcomer.surfer)
      return newcomer
    } catch {
      if await !Backend.shared.isSignedIn { leave() } else if surfer == nil { member = .unreachable }
      return nil
    }
  }

  func updatedProfile(_ updated: Surfer) {
    if surfer?.id == updated.id { member = .surfer(updated) }
  }

  func signOut() async {
    await Backend.shared.signOut()
    if await !Backend.shared.isSignedIn { leave() }
  }

  func leave() {
    guard member != .guest else { return }
    if surfer != nil {
      sheet = nil
      destination = nil
      drafts.removeAll()
      toast = nil
    }
    member = .guest
    resetVisibility()
  }

  private func resetVisibility() {
    shelf = nil
    visibility += 1
  }

  func setBlocked(_ id: String, blocked: Bool) async throws {
    try await Glidr.setBlocked(id, blocked: blocked)
    await Backend.shared.forgetAnswers()
    resetVisibility()
  }

  func refresh() {
    Task {
      await Backend.shared.forgetAnswers()
      changes += 1
      await stock()
    }
  }

  func stock() async {
    guard member != .restoring && member != .unreachable else { return }
    stockRequest += 1
    let request = stockRequest, scope = visibility
    if shelf == nil, member == .guest, let saved = await Backend.savedShelf(), request == stockRequest, scope == visibility {
      shelf = saved
      restocked += 1
    }
    if let news = try? await Backend.shared.shelf(after: shelf), request == stockRequest, scope == visibility {
      shelf = news
      restocked += 1
    }
  }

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
      do { try await Backend.$account.withValue(surfer.id) { try await action(surfer) } } catch { say(feedback(error)) }
    case .guest: sheet = .signIn(then: action)
    case .restoring, .unreachable: say("Can't reach Glidr. Check your connection.")
    }
  }
}
