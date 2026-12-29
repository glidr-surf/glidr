import SwiftUI

struct Scale: View {
  struct Dot { let value: Double; let color: Color; var row = 0 }
  private struct Place: Hashable { let value: Double; let row: Int }

  private static let dot: CGFloat = 22
  let ride: Ride
  let dots: [Dot]

  var body: some View {
    let gathered = Dictionary(grouping: dots) { Place(value: $0.value, row: $0.row) }.sorted { $0.key.value < $1.key.value }
    VStack(alignment: .leading, spacing: 4) {
      Text(ride.name).font(.copyStrong)
      GeometryReader { box in
        Capsule().fill(Color.line).frame(height: 6).position(x: box.size.width / 2, y: 13)
        ForEach(gathered, id: \.key) { place, same in
          Circle().fill(same[0].color).strokeBorder(Color.paper, lineWidth: .onLine).frame(width: Self.dot)
            .overlay { if same.count > 1 { Text("\(same.count)").font(.tinyStrong).foregroundStyle(Color.paper).dynamicTypeSize(.large) } }
            .position(x: Self.dot / 2 + (place.value - 1) / 9 * (box.size.width - Self.dot), y: 13 + Double(place.row) * 8)
        }
      }
      .frame(height: 26)
      HStack { Text(ride.low); Spacer(); Text(ride.high) }.font(.small).foregroundStyle(Color.mid)
    }
    .padding(.bottom, 20)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(ride.name), from \(ride.low) to \(ride.high)")
    .accessibilityValue(dots.map { "\($0.value.formatted()) out of 10" }.joined(separator: ", "))
  }
}

struct WaveBars: View {
  let sides: [(facts: BoardFacts, color: Color)]

  var body: some View {
    let most = sides.flatMap(\.facts.waves.values).max() ?? 1
    HStack(alignment: .bottom, spacing: 4) {
      ForEach(Words.waves, id: \.0) { wave, name in
        VStack(spacing: 8) {
          HStack(alignment: .bottom, spacing: 2) {
            ForEach(sides.indices, id: \.self) { side in
              let share = sides[side].facts.waves[wave] ?? 0
              VStack(spacing: 4) {
                if share > 0 { Text("\(Int((share * 100).rounded()))%").font(.tinyStrong).lineLimit(1).minimumScaleFactor(0.7) }
                UnevenRoundedRectangle(topLeadingRadius: 6, topTrailingRadius: 6).fill(share > 0 ? sides[side].color : .line).frame(height: share > 0 ? 20 + 52 * share / most : 4)
              }
            }
          }
          .frame(height: 96, alignment: .bottom)
          Text(name).font(.tiny).foregroundStyle(sides.contains { $0.facts.waves[wave] != nil } ? Color.ink : .mid)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
      }
    }
  }
}
