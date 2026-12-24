import SwiftUI

struct Stars: View {
  let rating: Double
  var size = IconSize.s

  var body: some View {
    HStack(spacing: 2) {
      ForEach(1...5, id: \.self) { star in
        Icon(.starFull, size: size).opacity(star <= Int(rating.rounded()) ? 1 : 0.2)
      }
    }
    .foregroundStyle(Color.ink)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(rating.oneDecimal) out of 5")
  }
}

struct TapStars: View {
  var rating = 0
  var size = IconSize.l
  var spacing: CGFloat = 16
  var name = "star"
  let rate: (Int) -> Void

  var body: some View {
    HStack(spacing: 0) {
      ForEach(1...5, id: \.self) { star in
        Button { rate(star) } label: {
          Icon(star <= rating ? .starFull : .star, size: size)
            .foregroundStyle(star <= rating ? Color.surfRed : .ink)
            .frame(width: size.rawValue + spacing, height: max(48, size.rawValue + spacing))
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(plural(star, "star"))
        .accessibilityIdentifier("\(name)-\(star)")
      }
    }
    .padding(.leading, -spacing / 2)
    .sensoryFeedback(.selection, trigger: rating)
  }
}
