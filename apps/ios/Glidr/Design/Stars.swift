import SwiftUI

struct Stars: View {
  let rating: Double
  var size: CGFloat = 16

  var body: some View {
    HStack(spacing: size * 0.15) {
      ForEach(1...5, id: \.self) { star in
        Image(systemName: "star.fill").font(.system(size: size)).opacity(star <= Int(rating.rounded()) ? 1 : 0.2)
      }
    }
    .foregroundStyle(Color.ink)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(rating.oneDecimal) out of 5")
  }
}

struct TapStars: View {
  var rating = 0
  var size: CGFloat = 32
  var spacing: CGFloat = 16
  var name = "star"
  let rate: (Int) -> Void

  var body: some View {
    HStack(spacing: 0) {
      ForEach(1...5, id: \.self) { star in
        Button { rate(star) } label: {
          Image(systemName: star <= rating ? "star.fill" : "star")
            .font(.system(size: size, weight: .semibold))
            .foregroundStyle(star <= rating ? Color.surfRed : .ink)
            .frame(width: size + spacing, height: max(48, size + spacing))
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
