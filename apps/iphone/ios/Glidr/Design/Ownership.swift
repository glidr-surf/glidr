import SwiftUI

struct Ownership: View {
  private static let source: AttributedString = {
    var words = AttributedString("Open source")
    words.link = URL(string: "https://github.com/glidr-surf/glidr")
    words.font = .smallStrong
    words.foregroundColor = .ink
    return words
  }()

  var body: some View {
    Text("Community-owned. \(Text(Self.source)). Nobody pays to be on here.")
      .font(.small).foregroundStyle(Color.mid).accessibilityIdentifier("source")
  }
}
