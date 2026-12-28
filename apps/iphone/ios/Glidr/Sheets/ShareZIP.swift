import SwiftUI

final class PersonalZIP: Identifiable, Sendable {
  let url: URL
  init(_ url: URL) { self.url = url }
  func discard() { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
  deinit { discard() }
}

struct ShareZIP: UIViewControllerRepresentable {
  let zip: PersonalZIP
  let finish: @MainActor @Sendable () -> Void

  func makeCoordinator() -> PersonalZIP { zip }

  func makeUIViewController(context: Context) -> UIActivityViewController {
    let controller = UIActivityViewController(activityItems: [zip.url], applicationActivities: nil)
    controller.completionWithItemsHandler = { [finish] _, _, _, _ in Task { @MainActor in finish() } }
    return controller
  }

  func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}

  static func dismantleUIViewController(_ controller: UIActivityViewController, coordinator: PersonalZIP) { coordinator.discard() }
}
