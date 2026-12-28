import SwiftUI

struct Field: View {
  let label: String
  @Binding var text: String
  let prompt: String

  init(_ label: String, text: Binding<String>, prompt: String = "") { (self.label, _text, self.prompt) = (label, text, prompt) }

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(label).font(.smallStrong).accessibilityHidden(true)
      TextField(label, text: $text, prompt: Text(prompt).foregroundStyle(Color.mid)).font(.copy).autocorrectionDisabled()
        .padding(.horizontal, 16).frame(height: 52).modifier(Well())
    }
  }
}

struct Well: ViewModifier {
  @FocusState private var isFocused: Bool

  func body(content: Content) -> some View {
    content.focused($isFocused)
      .background(Color.well, in: .rect(cornerRadius: .wellRadius))
      .contentShape(.rect)
      .onTapGesture { isFocused = true }
  }
}

struct Footer<Content: View>: View {
  let problem: String?
  @ViewBuilder let content: Content

  var body: some View {
    VStack(spacing: 8) {
      if let problem { Text(problem).font(.small).foregroundStyle(Color.surfRed) }
      content
    }
    .padding(.horizontal, 20).padding(.vertical, 12)
    .background(Color.paper)
  }
}

struct Ask<Content: View>: View {
  let title: String
  @ViewBuilder let content: Content

  init(_ title: String, @ViewBuilder content: () -> Content) { (self.title, self.content) = (title, content()) }

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(title).font(.copyStrong).accessibilityAddTraits(.isHeader)
      content
    }
  }
}

struct Picks: View {
  let options: [String]
  let isOn: (String) -> Bool
  let label: (String) -> String
  let pick: (String) -> Void

  init(_ options: [String], isOn: @escaping (String) -> Bool, label: @escaping (String) -> String = \.asSentence, pick: @escaping (String) -> Void) {
    (self.options, self.isOn, self.label, self.pick) = (options, isOn, label, pick)
  }

  var body: some View {
    Flow(gap: 8) {
      ForEach(options, id: \.self) { option in Pick(label: label(option), isOn: isOn(option)) { pick(option) }.accessibilityIdentifier("pick-\(option)") }
    }
  }
}

struct Pick: View {
  let label: String
  let isOn: Bool
  var fills = false
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      Text(label).font(.smallStrong).foregroundStyle(isOn ? Color.paper : .ink).lineLimit(1)
        .padding(.horizontal, fills ? 8 : 16).frame(maxWidth: fills ? .infinity : nil, minHeight: fills ? 44 : 36)
        .background(isOn ? Color.brand : .well, in: .capsule)
        .frame(minHeight: 44)
        .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(isOn ? .isSelected : [])
    .sensoryFeedback(.selection, trigger: isOn)
  }
}

struct PickRow<Value: Hashable, Lead: View>: View {
  let options: [Value?]
  let name: String
  @Binding var picked: Value?
  let label: (Value) -> String
  @ViewBuilder let lead: Lead

  var body: some View {
    ScrollView(.horizontal) {
      HStack(spacing: 8) {
        lead
        ForEach(options, id: \.self) { value in
          let label = value.map(label) ?? "All"
          Pick(label: label, isOn: picked == value) { picked = value }.accessibilityIdentifier("\(name)-\(label)")
        }
      }
    }
    .contentMargins(.horizontal, 20, for: .scrollContent)
    .scrollIndicators(.hidden)
    .padding(.horizontal, -20)
  }
}

struct Switch<Value: Hashable>: View {
  @Environment(\.accessibilityReduceMotion) private var isStill
  @Namespace private var thumb
  let options: [(value: Value, label: String)]
  let name: String
  @Binding var picked: Value

  init(_ options: [(Value, String)], name: String, picked: Binding<Value>) {
    (self.options, self.name, _picked) = (options.map { (value: $0.0, label: $0.1) }, name, picked)
  }

  var body: some View {
    HStack(spacing: 0) {
      ForEach(options, id: \.value) { value, label in
        let isOn = picked == value
        Button { picked = value } label: {
          Text(label).font(.smallStrong).lineLimit(1).minimumScaleFactor(0.8)
            .foregroundStyle(isOn ? Color.ink : .mid)
            .padding(.horizontal, 8).frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { if isOn { Capsule().fill(Color.paper).floating().matchedGeometryEffect(id: "thumb", in: thumb) } }
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
        .accessibilityIdentifier("\(name)-\(value)")
      }
    }
    .padding(4)
    .frame(height: 44)
    .background(Color.line, in: .capsule)
    .animation(isStill ? nil : .snappy(duration: 0.25), value: picked)
    .sensoryFeedback(.selection, trigger: picked)
  }
}

private struct Flow: Layout {
  let gap: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let places = arrange(subviews, within: proposal.width ?? .infinity)
    return CGSize(width: proposal.width ?? places.map(\.maxX).max() ?? 0, height: places.map(\.maxY).max() ?? 0)
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    for (view, place) in zip(subviews, arrange(subviews, within: bounds.width)) {
      view.place(at: CGPoint(x: bounds.minX + place.minX, y: bounds.minY + place.minY), proposal: .init(place.size))
    }
  }

  private func arrange(_ subviews: Subviews, within width: CGFloat) -> [CGRect] {
    var origin = CGPoint.zero, rowHeight: CGFloat = 0
    return subviews.map { view in
      let size = view.sizeThatFits(.unspecified)
      if origin.x > 0, origin.x + size.width > width { origin = CGPoint(x: 0, y: origin.y + rowHeight); rowHeight = 0 }
      defer { origin.x += size.width + gap; rowHeight = max(rowHeight, size.height) }
      return CGRect(origin: origin, size: size)
    }
  }
}

struct OneToTen: View {
  let name: String
  @Binding var value: Double?

  var body: some View {
    HStack(spacing: 0) {
      ForEach(1...10, id: \.self) { step in
        let isOn = value == Double(step)
        Button { value = isOn ? nil : Double(step) } label: {
          Circle().fill(isOn ? Color.surfRed : .faint).frame(width: isOn ? 24 : 6).frame(maxWidth: .infinity, minHeight: 44).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(name) \(step) of 10").accessibilityAddTraits(isOn ? .isSelected : [])
        .accessibilityIdentifier("\(name)-\(step)")
      }
    }
    .background { Capsule().fill(Color.line).frame(height: 6) }
    .animation(.snappy(duration: 0.15), value: value)
    .sensoryFeedback(.selection, trigger: value)
  }
}
