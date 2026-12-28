import SwiftUI

struct ProductCredit: View {
  let maker, name: String
  let source: String?
  var pictured = true

  private var productLink: URL? {
    guard let source, var parts = URLComponents(string: source),
          let scheme = parts.scheme?.lowercased(), ["https", "http"].contains(scheme),
          let host = parts.host, !host.isEmpty, parts.user == nil, parts.password == nil else { return nil }
    parts.scheme = "https"
    return parts.url
  }

  var body: some View {
    if let productLink {
      let label = "\(pictured ? "Catalogue photo" : "Product page") · \(maker)"
      Link(destination: productLink) {
        HStack(spacing: 4) {
          Text(label).multilineTextAlignment(.leading)
          Icon(.forward, size: .xs)
        }
      }
      .buttonStyle(LinkButton(font: .tinyStrong))
      .accessibilityLabel(label).accessibilityHint("Opens the \(name) product listing")
    } else if pictured {
      Text("Catalogue photo · Source unavailable").font(.tiny)
    }
  }
}
