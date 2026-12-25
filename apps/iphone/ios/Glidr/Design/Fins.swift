import SwiftUI

private struct FinShape: Shape {
  func path(in box: CGRect) -> Path {
    let at = { (x: Double, y: Double) in CGPoint(x: box.minX + x * box.width / 100, y: box.minY + y * box.height / 100) }
    return Path { path in
      path.move(to: at(10, 84))
      path.addCurve(to: at(84, 12), control1: at(22, 50), control2: at(44, 18))
      path.addCurve(to: at(87, 18), control1: at(88, 11), control2: at(90, 15))
      path.addCurve(to: at(76, 84), control1: at(73, 33), control2: at(69, 58))
      path.closeSubpath()
    }
  }
}

struct FinPicture: View {
  let fin: Fin
  let size: CGFloat

  var body: some View {
    Group {
      if let photo = fin.photo {
        RemoteImage(url: photo, placeholder: 1).aspectRatio(contentMode: .fit)
      } else {
        FinShape().fill(Color.blank).overlay { FinShape().stroke(Color.ink, lineWidth: .inkLine) }
      }
    }
    .frame(width: size, height: size)
    .shadow(color: .ink.opacity(0.18), radius: 3, y: 4)
    .accessibilityHidden(true)
  }
}

struct FinRow: View {
  let fin: Fin

  var body: some View {
    HStack(spacing: 16) {
      FinPicture(fin: fin, size: 56)
      VStack(alignment: .leading, spacing: 2) {
        Text(fin.name).font(.copyBold)
        Text(fin.maker).font(.small).foregroundStyle(Color.mid)
      }
      Spacer(minLength: 0)
      if let surfers = fin.surfers {
        Text(plural(surfers, "surfer")).font(.small).foregroundStyle(Color.mid)
      } else if let rating = fin.avgRating {
        HStack(spacing: 4) {
          Icon(.starFull, size: .xs)
          Text(rating.oneDecimal).font(.smallBold)
          Text("(\(fin.opinionCount))").font(.small).foregroundStyle(Color.mid)
        }
      }
    }
    .foregroundStyle(Color.ink)
    .multilineTextAlignment(.leading)
    .frame(minHeight: 76).contentShape(.rect)
    .overlay(alignment: .top) { Rule() }
  }
}

struct FinLink: View {
  let fin: Fin

  var body: some View {
    NavigationLink(value: Page.fin(fin.id)) { FinRow(fin: fin) }.buttonStyle(.plain).accessibilityIdentifier("fin-\(fin.id)")
  }
}
