import SwiftUI

extension Color {
  static let paper = Color(hex: 0xF2E6CE)
  static let ink = Color(hex: 0x1A1714)
  static let mid = Color(hex: 0x6A5A40)
  static let line = Color(hex: 0xD8C8A8)
  static let well = Color(hex: 0xEADCBF)
  static let blank = Color(hex: 0xFBF6EA)
  static let surfRed = Color(hex: 0xE8432A)
  static let surfYellow = Color(hex: 0xFFD000)
  static let surfBlue = Color(hex: 0x2A5CA8)

  private init(hex: UInt32) {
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
  static func display(_ size: CGFloat) -> Font { .custom("BebasNeue-Regular", fixedSize: size) }
  static let copy = Font.custom("DMSans-Regular", size: 17, relativeTo: .body)
  static let copyMedium = Font.custom("DMSans-Medium", size: 17, relativeTo: .body)
  static let copyBold = Font.custom("DMSans-Bold", size: 17, relativeTo: .body)
  static let small = Font.custom("DMSans-Regular", size: 14, relativeTo: .footnote)
  static let smallBold = Font.custom("DMSans-Bold", size: 14, relativeTo: .footnote)
}

extension View {
  @ViewBuilder func tightLines(_ size: CGFloat) -> some View {
    if #available(iOS 26, *) { lineHeight(.exact(points: size)) } else { self }
  }
}

struct Headline: View {
  let text: String
  let size: CGFloat
  var smallest: CGFloat = 0.35

  init(_ text: String, size: CGFloat, smallest: CGFloat = 0.35) { (self.text, self.size, self.smallest) = (text, size, smallest) }

  var body: some View {
    ViewThatFits(in: .horizontal) {
      ForEach(Array(stride(from: 1, through: smallest, by: -0.05)), id: \.self) { lines(size * $0) }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(text.replacing("\n", with: " "))
    .accessibilityAddTraits(.isHeader)
  }

  private func lines(_ size: CGFloat) -> some View {
    VStack(alignment: .leading, spacing: -size * 0.24) {
      ForEach(Array(text.uppercased().split(separator: "\n").enumerated()), id: \.offset) { Text($1).font(.display(size)).lineLimit(1).fixedSize() }
    }
  }
}

struct BigButton: ButtonStyle {
  @Environment(\.isEnabled) private var isEnabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.custom("DMSans-Bold", size: 19, relativeTo: .body))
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
      .overlay { Capsule().stroke(color, lineWidth: 1.5) }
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
  var body: some View { Color.line.frame(height: 1) }
}

struct Section<Content: View, Accessory: View>: View {
  let title: String?
  @ViewBuilder let accessory: Accessory
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Rule()
      if let title {
        HStack { Text(title).font(.copyBold).accessibilityAddTraits(.isHeader); Spacer(); accessory }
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
