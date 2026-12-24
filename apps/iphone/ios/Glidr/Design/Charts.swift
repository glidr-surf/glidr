import SwiftUI

struct Scale: View {
  struct Dot { let value: Double; let color: Color; var row = 0 }

  private static let dot: CGFloat = 16
  let ride: Ride
  let dots: [Dot]

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(ride.name).font(.copy)
      GeometryReader { box in
        Color.ink.frame(height: .inkLine).position(x: box.size.width / 2, y: 13)
        ForEach(dots.indices, id: \.self) { index in
          let dot = dots[index]
          Circle().fill(dot.color.opacity(dot.row == 0 ? 0.75 : 1)).frame(width: Self.dot)
            .position(x: Self.dot / 2 + (dot.value - 1) / 9 * (box.size.width - Self.dot), y: 13 + Double(dot.row) * 8)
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
    HStack(alignment: .bottom, spacing: 4) {
      ForEach(Words.waves, id: \.0) { wave, name in
        VStack(spacing: 8) {
          HStack(alignment: .bottom, spacing: 2) {
            ForEach(sides.indices, id: \.self) { side in
              let share = sides[side].facts.waves[wave] ?? 0
              (share > 0 ? sides[side].color : .line).frame(height: share > 0 ? 12 + 48 * share : 3)
            }
          }
          .frame(height: 60, alignment: .bottom)
          Text(name).font(.tiny).foregroundStyle(sides.contains { $0.facts.waves[wave] != nil } ? Color.ink : .mid)
        }
        .frame(maxWidth: .infinity)
      }
    }
  }
}
