import SwiftUI

enum Appearance: String {
  case system, light, dark

  var scheme: ColorScheme? {
    switch self {
    case .system: nil
    case .light: .light
    case .dark: .dark
    }
  }
}

struct AppAppearance: ViewModifier {
  @AppStorage("appearance") private var appearance = Appearance.system

  func body(content: Content) -> some View {
    content.preferredColorScheme(appearance.scheme)
  }
}

extension Color {
  init(hex: UInt32) {
    self.init(red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }

  init(hex: UInt32, dark: UInt32) {
    let day = UIColor(Color(hex: hex)), night = UIColor(Color(hex: dark))
    self.init(uiColor: UIColor { traits in traits.userInterfaceStyle == .dark ? night : day })
  }
}

extension Ink {
  var color: Color {
    switch self {
    case .red: .posterRed
    case .blue: .posterBlue
    case .yellow: .surfYellow
    }
  }
  var text: Color { self == .yellow ? .deep : .white }

  var chart: Color {
    switch self {
    case .red: .surfRed
    case .blue: .surfBlue
    case .yellow: .ink
    }
  }
}

extension Double {
  var oneDecimal: String { formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "en_GB"))) }
}

extension Font {
  private enum Cut: String { case regular = "DMSans-Regular", strong = "DMSans-SemiBold", bold = "DMSans-Bold" }

  static func fitted(_ size: CGFloat) -> Font { .custom("BebasNeue-Regular", fixedSize: size) }
  private static func sans(_ cut: Cut, _ size: TextSize, _ style: TextStyle) -> Font { .custom(cut.rawValue, size: size.rawValue, relativeTo: style) }

  static let tiny = sans(.regular, .tiny, .caption)
  static let tinyStrong = sans(.strong, .tiny, .caption)
  static let small = sans(.regular, .small, .footnote)
  static let smallStrong = sans(.strong, .small, .footnote)
  static let copy = sans(.regular, .body, .body)
  static let copyStrong = sans(.strong, .body, .body)
  static let title = sans(.bold, .title, .title3)
  static let page = sans(.bold, .page, .title)

  @MainActor static func dressBars() {
    UINavigationBar.appearance().titleTextAttributes = [.font: UIFont(name: Cut.bold.rawValue, size: TextSize.body.rawValue)!, .foregroundColor: UIColor(.ink)]
  }
}

extension View {
  @ViewBuilder func tightLines(_ height: CGFloat) -> some View {
    if #available(iOS 26, *) { lineHeight(.exact(points: height)) } else { self }
  }

  func displayed(_ height: CGFloat) -> some View {
    font(.fitted(height)).tightLines((height * 0.94).rounded()).textRenderer(Unclipped(by: height * 0.2)).offset(y: -height * 0.08)
  }

  func card() -> some View {
    padding(20).frame(maxWidth: .infinity, alignment: .leading).background(Color.well, in: .rect(cornerRadius: .cardRadius))
  }

  @ViewBuilder func scrollsBehindBar() -> some View {
    if #available(iOS 26, *) { scrollEdgeEffectHidden(true, for: .bottom) } else { self }
  }

  func floating() -> some View {
    shadow(color: .deep.opacity(0.06), radius: 1, y: 1).shadow(color: .deep.opacity(0.1), radius: 12, y: 8)
  }

  func solid() -> some View { buttonStyle(.borderedProminent).tint(.paper).foregroundStyle(Color.ink) }

  func underlined() -> some View { overlay(alignment: .bottom) { Rule() } }
}

struct Heading: View {
  let text: String

  init(_ text: String) { self.text = text }

  var body: some View { Text(text).font(.title).tracking(-0.4).accessibilityAddTraits(.isHeader) }
}

struct Headline: View {
  let text: String

  init(_ text: String) { self.text = text }

  var body: some View {
    Name(text, size: .s).accessibilityAddTraits(.isHeader)
  }
}

struct Name: View {
  let text: String
  let size: DisplaySize

  init(_ text: String, size: DisplaySize) { (self.text, self.size) = (text, size) }

  var body: some View {
    ViewThatFits(in: .horizontal) {
      ForEach(Array(stride(from: 1, through: 0.35, by: -0.05)), id: \.self) { lines(size.rawValue * $0) }
    }
    .multilineTextAlignment(.leading)
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(text)
  }

  private func lines(_ height: CGFloat) -> some View {
    ZStack(alignment: .topLeading) {
      ForEach(Array(text.split(separator: " ").enumerated()), id: \.offset) { Text($1).font(.fitted(height)).fixedSize().hidden() }
      Text(text).displayed(height).fixedSize(horizontal: false, vertical: true).frame(idealWidth: 0, maxWidth: .infinity, alignment: .leading)
    }
    .textCase(.uppercase)
  }
}

private struct Unclipped: TextRenderer {
  let displayPadding: EdgeInsets

  init(by room: CGFloat) { displayPadding = EdgeInsets(top: room, leading: 0, bottom: room, trailing: 0) }

  func draw(layout: Text.Layout, in context: inout GraphicsContext) {
    for line in layout { context.draw(line) }
  }
}

struct FilledButton: ButtonStyle {
  enum Look { case main, quiet }

  @Environment(\.isEnabled) private var isEnabled
  let look: Look
  var isSmall = false

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(isSmall ? .smallStrong : .copyStrong)
      .foregroundStyle(!isEnabled ? Color.faint : look == .main ? .paper : .ink)
      .lineLimit(1)
      .padding(.horizontal, 20)
      .frame(maxWidth: isSmall ? nil : .infinity, minHeight: isSmall ? 44 : 52)
      .background(isEnabled && look == .main ? Color.brand : .well, in: .capsule)
      .contentShape(.capsule)
      .modifier(Pressed(isPressed: configuration.isPressed))
  }
}

struct Pressed: ViewModifier {
  @Environment(\.accessibilityReduceMotion) private var isStill
  let isPressed: Bool

  func body(content: Content) -> some View {
    content
      .scaleEffect(isPressed && !isStill ? 0.97 : 1)
      .opacity(isPressed && isStill ? 0.7 : 1)
      .animation(.snappy(duration: 0.16), value: isPressed)
  }
}

struct LinkButton: ButtonStyle {
  var font = Font.smallStrong

  func makeBody(configuration: Configuration) -> some View {
    configuration.label.font(font).frame(minHeight: 44).contentShape(.rect).opacity(configuration.isPressed ? 0.5 : 1)
  }
}

extension ButtonStyle where Self == FilledButton {
  static var main: FilledButton { .init(look: .main) }
  static var quiet: FilledButton { .init(look: .quiet) }
  static func small(_ look: FilledButton.Look) -> FilledButton { .init(look: look, isSmall: true) }
}
extension ButtonStyle where Self == LinkButton { static var link: LinkButton { .init() } }

struct Rule: View {
  var body: some View { Color.line.frame(height: .ruleLine) }
}

struct Section<Content: View, Accessory: View>: View {
  let title: String
  @ViewBuilder let accessory: Accessory
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 16) { Heading(title); Spacer(minLength: 0); accessory }.frame(minHeight: 44).padding(.bottom, 8)
      content
    }
    .padding(.vertical, 24)
  }
}

extension Section where Accessory == EmptyView {
  init(_ title: String, @ViewBuilder content: () -> Content) {
    self.init(title: title, accessory: { EmptyView() }, content: content)
  }
}

struct Toast: View {
  let message: String?

  var body: some View {
    ZStack {
      if let message {
        Text(message)
          .font(.smallStrong).foregroundStyle(Color.paper)
          .padding(.vertical, 12).padding(.horizontal, 20)
          .background(Color.ink, in: .capsule)
          .padding(.bottom, 80)
          .transition(.move(edge: .bottom).combined(with: .opacity))
          .accessibilityAddTraits(.isStaticText)
      }
    }
    .animation(.snappy, value: message)
  }
}

extension ToolbarContent {
  @ToolbarContentBuilder func bare() -> some ToolbarContent {
    if #available(iOS 26, *) { sharedBackgroundVisibility(.hidden) } else { self }
  }
}
