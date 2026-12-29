import SwiftUI

enum Lift { case shelf, poster }

extension View {
  func lifted(_ lift: Lift = .shelf) -> some View {
    shadow(color: .deep.opacity(0.35), radius: 0.5)
      .shadow(color: .deep.opacity(lift == .shelf ? 0.16 : 0.28), radius: lift == .shelf ? 3 : 8, y: lift == .shelf ? 5 : 12)
  }
}

struct BoardPicture: View {
  let kind: BoardKind
  var length, width: Double?
  var photo: URL?
  var local: UIImage?
  let height: CGFloat
  var lift = Lift.shelf

  init(_ board: Board, photo: URL? = nil, local: UIImage? = nil, height: CGFloat, lift: Lift = .shelf) {
    (kind, length, width) = (board.type, board.length, board.width)
    (self.photo, self.local, self.height, self.lift) = (photo ?? board.photo, local, height, lift)
  }

  init(kind: BoardKind, height: CGFloat) { (self.kind, self.height) = (kind, height) }

  var body: some View {
    Group {
      if let local {
        Image(uiImage: local).resizable().scaledToFit()
      } else {
        RemoteImage(url: photo) {
          BoardShape(kind: kind, length: length, width: width)
            .fill(Color.blank)
            .stroke(Color.faint, style: .init(lineWidth: max(1, height / 120), lineJoin: .round))
            .overlay { Stringer(notch: kind.shape.notch).stroke(Color.faint, lineWidth: max(0.8, height / 200)) }
            .aspectRatio(BoardShape.ratio(kind, length, width), contentMode: .fit)
            .padding(2)
        }
      }
    }
    .frame(height: height)
    .lifted(lift)
    .accessibilityHidden(true)
  }
}

extension BoardKind {
  var typicalLength: Double {
    switch self {
    case .log: 112
    case .mid: 84
    case .fish: 67
    case .gun: 100
    case .short, .alt: 71
    }
  }

  fileprivate var shape: (nose: Double, wide: Double, tail: Double, notch: Double, width: Double, isPin: Bool) {
    switch self {
    case .fish: (0.34, 0.42, 0.62, 0.087, 21, false)
    case .log: (1.15, 0.45, 0.55, 0, 23, false)
    case .mid: (0.55, 0.45, 0.22, 0, 21, true)
    case .short: (0.16, 0.45, 0.5, 0, 19.5, false)
    case .alt: (0.6, 0.4, 0.5, 0.047, 19.5, false)
    case .gun: (0.15, 0.45, 0.08, 0, 19, true)
    }
  }
}

extension Board {
  var drawnLength: Double { length ?? type.typicalLength }
}

private struct BoardShape: Shape {
  let kind: BoardKind
  let length, width: Double?

  static func ratio(_ kind: BoardKind, _ length: Double?, _ width: Double?) -> CGFloat {
    (width ?? kind.shape.width) / (length ?? kind.typicalLength)
  }

  func path(in box: CGRect) -> Path {
    let shape = kind.shape
    let (hip, curve, end, low) = shape.isPin ? (0.8, 0.5, 0, 0.985) : (0.74, shape.tail * 1.3, shape.tail, 0.92)
    let at = { (across: Double, down: Double) in CGPoint(x: box.midX + across * box.width / 2, y: box.minY + down * box.height) }
    return Path { path in
      path.move(to: at(0, 0))
      path.addCurve(to: at(1, shape.wide), control1: at(shape.nose, 0), control2: at(1, 0.16))
      path.addCurve(to: at(end, 1), control1: at(1, hip), control2: at(curve, low))
      if shape.notch > 0 { path.addLine(to: at(0, 1 - shape.notch)) }
      path.addLine(to: at(-end, 1))
      path.addCurve(to: at(-1, shape.wide), control1: at(-curve, low), control2: at(-1, hip))
      path.addCurve(to: at(0, 0), control1: at(-1, 0.16), control2: at(-shape.nose, 0))
      path.closeSubpath()
    }
  }
}

private struct Stringer: Shape {
  let notch: Double

  func path(in box: CGRect) -> Path {
    Path { path in
      path.move(to: CGPoint(x: box.midX, y: box.minY))
      path.addLine(to: CGPoint(x: box.midX, y: box.maxY - box.height * notch))
    }
  }
}

struct RemoteImage<Placeholder: View>: View {
  let url: URL?
  @ViewBuilder let placeholder: () -> Placeholder
  @State private var loaded: (url: URL, image: UIImage)?

  var body: some View {
    if let url, let image = loaded?.url == url ? loaded?.image : ImageStore.cached(url) {
      Image(uiImage: image).resizable().scaledToFit()
    } else {
      placeholder().task(id: url) {
        guard let url, let image = await ImageStore.load(url), !Task.isCancelled else { return }
        loaded = (url, image)
      }
    }
  }
}

@MainActor
private enum ImageStore {
  private static let cache: NSCache<NSURL, UIImage> = {
    let cache = NSCache<NSURL, UIImage>()
    cache.totalCostLimit = 64 * 1024 * 1024
    return cache
  }()
  private static let session: URLSession = {
    let settings = URLSessionConfiguration.default
    settings.urlCache = URLCache(memoryCapacity: 0, diskCapacity: 200_000_000)
    settings.requestCachePolicy = .returnCacheDataElseLoad
    return URLSession(configuration: settings)
  }()

  static func cached(_ url: URL) -> UIImage? { cache.object(forKey: url as NSURL) }

  static func load(_ url: URL) async -> UIImage? {
    if let image = cached(url) { return image }
    guard let (data, _) = try? await session.data(from: url), !Task.isCancelled,
          let image = await UIImage(data: data)?.byPreparingForDisplay() else { return nil }
    if let pixels = image.cgImage {
      cache.setObject(image, forKey: url as NSURL, cost: pixels.bytesPerRow * pixels.height)
    }
    return image
  }
}
