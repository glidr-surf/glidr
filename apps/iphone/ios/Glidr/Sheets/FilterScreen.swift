import SwiftUI

struct FilterScreen: View {
  @Environment(\.dismiss) private var dismiss
  @Binding var type: BoardKind?
  @Binding var sizes: Sizes
  let found: Int?
  let hasMore: Bool

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 32) {
          Ask("What kind?") {
            Picks(BoardKind.allCases.map(\.rawValue), isOn: { $0 == type?.rawValue }) { type = $0 == type?.rawValue ? nil : BoardKind(rawValue: $0) }
          }
          ForEach(Measure.allCases, id: \.self) { measure in
            RangeSlider(measure: measure, span: Binding(get: { sizes[measure] ?? Span() }, set: { sizes[measure] = $0 == Span() ? nil : $0 }))
          }
          Text("Sizes are the shaper's stock sizes. Boards without any listed drop out.").font(.small).foregroundStyle(Color.mid)
          if type != nil || !sizes.isEmpty { Button("Clear it all") { type = nil; sizes = [:] }.buttonStyle(.link).padding(.top, -24).accessibilityIdentifier("filter-clear") }
        }
        .padding(20)
      }
      .navigationTitle("Filter")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        CloseButton()
      }
      .safeAreaInset(edge: .bottom, spacing: 0) {
        Footer(problem: nil) {
          Button(label) { dismiss() }.buttonStyle(.main).disabled(found == 0).accessibilityIdentifier("filter-done")
        }
      }
    }
    .presentationBackground(Color.paper)
    .modifier(AppAppearance())
    .presentationDragIndicator(.visible)
  }

  private var label: String {
    switch found {
    case nil: "Show boards"
    case 0: "Nothing fits"
    case let found?: hasMore ? "Show \(found)+ boards" : "Show \(plural(found, "board"))"
    }
  }
}

private struct RangeSlider: View {
  private enum End: String { case from, to }

  let measure: Measure
  @Binding var span: Span
  @State private var held: Span?
  @State private var start: Double?

  private var now: Span { held ?? span }
  private var low: Double { now.from ?? measure.bounds.lowerBound }
  private var high: Double { now.to ?? measure.bounds.upperBound }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack {
        Text(measure.name).font(.copyStrong).accessibilityAddTraits(.isHeader)
        Spacer()
        Text(measure.describe(now)).font(.copy).foregroundStyle(now == Span() ? Color.mid : .ink).accessibilityIdentifier("span-\(measure.rawValue)")
      }
      GeometryReader { lane in
        let width = lane.size.width - 28
        let x = { (point: Double) in (point - measure.bounds.lowerBound) / (measure.bounds.upperBound - measure.bounds.lowerBound) * width }
        ZStack(alignment: .leading) {
          Capsule().fill(Color.line).frame(width: width, height: 6).offset(x: 14)
          Color.brand.frame(width: x(high) - x(low), height: 6).offset(x: 14 + x(low))
          thumb(.from, at: low, width: width).offset(x: x(low) - 8).zIndex(low > measure.middle ? 1 : 0)
          thumb(.to, at: high, width: width).offset(x: x(high) - 8)
        }
      }
      .frame(height: 44)
    }
    .sensoryFeedback(.selection, trigger: now)
  }

  private func thumb(_ end: End, at point: Double, width: CGFloat) -> some View {
    let isPicked = (end == .from ? now.from : now.to) != nil
    return Circle().fill(isPicked ? Color.brand : .white).stroke(Color.line, lineWidth: .ruleLine).frame(width: 28).floating()
      .frame(width: 44, height: 44).contentShape(.rect)
      .gesture(
        DragGesture(minimumDistance: 0, coordinateSpace: .global)
          .onChanged { drag in
            let origin = start ?? point
            start = origin
            held = moving(end, to: origin + drag.translation.width / width * (measure.bounds.upperBound - measure.bounds.lowerBound))
          }
          .onEnded { _ in
            if let held { span = held }
            (held, start) = (nil, nil)
          }
      )
      .accessibilityElement()
      .accessibilityLabel("\(measure.name) \(end.rawValue)")
      .accessibilityValue(measure.say(point))
      .accessibilityAdjustableAction { span = moving(end, to: point + ($0 == .increment ? measure.step : -measure.step)) }
      .accessibilityIdentifier("\(measure.rawValue)-\(end.rawValue)")
  }

  private func moving(_ end: End, to point: Double) -> Span {
    let point = min(max((point / measure.step).rounded() * measure.step, measure.bounds.lowerBound), measure.bounds.upperBound)
    var span = now
    switch end {
    case .from: span.from = point <= measure.bounds.lowerBound ? nil : min(point, high)
    case .to: span.to = point >= measure.bounds.upperBound ? nil : max(point, low)
    }
    return span
  }
}
