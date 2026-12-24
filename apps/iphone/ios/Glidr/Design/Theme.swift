import SwiftUI

extension Color {
  init(hex: UInt32) {
    self.init(red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }
}

extension Ink {
  var color: Color {
    switch self {
    case .red: .surfRed
    case .blue: .surfBlue
    case .yellow: .surfYellow
    }
  }
  var text: Color { self == .yellow ? .ink : .white }
}

extension Double {
  var oneDecimal: String { formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "en_GB"))) }
}

extension Font {
  private enum Cut: String { case regular = "DMSans-Regular", medium = "DMSans-Medium", bold = "DMSans-Bold" }

  static func display(_ size: DisplaySize) -> Font { fitted(size.rawValue) }
  static func fitted(_ size: CGFloat) -> Font { .custom("BebasNeue-Regular", fixedSize: size) }
  private static func sans(_ cut: Cut, _ size: TextSize, _ style: TextStyle) -> Font { .custom(cut.rawValue, size: size.rawValue, relativeTo: style) }

  static let tiny = sans(.regular, .tiny, .caption)
  static let tinyMedium = sans(.medium, .tiny, .caption)
  static let small = sans(.regular, .small, .footnote)
  static let smallMedium = sans(.medium, .small, .footnote)
  static let smallBold = sans(.bold, .small, .footnote)
  static let copy = sans(.regular, .body, .body)
  static let copyMedium = sans(.medium, .body, .body)
  static let copyBold = sans(.bold, .body, .body)
  static let largeMedium = sans(.medium, .large, .body)
  static let largeBold = sans(.bold, .large, .body)
  static let title = sans(.bold, .title, .title3)
}

extension View {
  @ViewBuilder func tightLines(_ size: DisplaySize) -> some View {
    if #available(iOS 26, *) { lineHeight(.exact(points: size.rawValue)) } else { self }
  }
}

struct Heading: View {
  let text: String

  init(_ text: String) { self.text = text }

  var body: some View { Text(text).font(.copyBold).accessibilityAddTraits(.isHeader) }
}

struct Headline: View {
  let text: String
  let size: DisplaySize

  init(_ text: String, size: DisplaySize = .xl) { (self.text, self.size) = (text, size) }

  var body: some View {
    ViewThatFits(in: .horizontal) {
      ForEach(Array(stride(from: 1, through: 0.35, by: -0.05)), id: \.self) { lines(size.rawValue * $0) }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(text.replacing("\n", with: " "))
    .accessibilityAddTraits(.isHeader)
  }

  private func lines(_ size: CGFloat) -> some View {
    VStack(alignment: .leading, spacing: -size * 0.24) {
      ForEach(Array(text.uppercased().split(separator: "\n").enumerated()), id: \.offset) { Text($1).font(.fitted(size)).lineLimit(1).fixedSize() }
    }
  }
}

struct BigButton: ButtonStyle {
  @Environment(\.isEnabled) private var isEnabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.largeBold)
      .foregroundStyle(isEnabled ? .white : .mid)
      .frame(maxWidth: .infinity, minHeight: 52)
      .background(isEnabled ? Color.surfRed : .line, in: .capsule)
      .opacity(configuration.isPressed ? 0.75 : 1)
  }
}

struct OutlineButton: ButtonStyle {
  var color = Color.ink

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.copyBold)
      .foregroundStyle(color)
      .padding(.horizontal, 20)
      .frame(minHeight: 44)
      .overlay { Capsule().stroke(color, lineWidth: .inkLine) }
      .contentShape(.capsule)
      .opacity(configuration.isPressed ? 0.6 : 1)
  }
}

struct LinkButton: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.underline().frame(minHeight: 44).contentShape(.rect).opacity(configuration.isPressed ? 0.6 : 1)
  }
}

extension ButtonStyle where Self == BigButton { static var big: BigButton { .init() } }
extension ButtonStyle where Self == OutlineButton { static var outline: OutlineButton { .init() } }
extension ButtonStyle where Self == LinkButton { static var link: LinkButton { .init() } }

struct Rule: View {
  var body: some View { Color.line.frame(height: .ruleLine) }
}

struct Section<Content: View, Accessory: View>: View {
  let title: String?
  @ViewBuilder let accessory: Accessory
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Rule()
      if let title {
        HStack { Heading(title); Spacer(); accessory }
          .padding(.top, 28).padding(.bottom, 16)
      } else {
        Spacer().frame(height: 28)
      }
      content.padding(.bottom, 28)
    }
  }
}

extension Section where Accessory == EmptyView {
  init(_ title: String? = nil, @ViewBuilder content: () -> Content) {
    self.init(title: title, accessory: { EmptyView() }, content: content)
  }
}

struct Toast: View {
  let message: String?

  var body: some View {
    if let message {
      Text(message)
        .font(.copy).foregroundStyle(Color.paper)
        .padding(.vertical, 12).padding(.horizontal, 20)
        .background(Color.ink, in: .capsule)
        .padding(.bottom, 80)
        .transition(.move(edge: .bottom).combined(with: .opacity))
        .accessibilityAddTraits(.isStaticText)
    }
  }
}
