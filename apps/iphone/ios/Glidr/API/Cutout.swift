import CoreImage
import CoreImage.CIFilterBuiltins
import Vision

struct Cutout: Equatable, Sendable {
  let png: Data
  let ink: Ink
  let full: Bool
}

enum CutoutError: Error {
  case unreadable
}

private let workingSize: CGFloat = 2000
private let outputHeight = 800.0
private let margin = 2.0

private struct Outline {
  let mask: CVPixelBuffer
  let angle, centreX, centreY, bottom, top, left, right: Double
  let score: Double
  let touchesEdge: Bool
}

@concurrent
func cutBoard(from input: Data) async throws -> Cutout {
  let context = CIContext()
  guard let original = CIImage(data: input, options: [.applyOrientationProperty: true]) else { throw CutoutError.unreadable }
  let fit = min(1, workingSize / max(original.extent.width, original.extent.height))
  let scaled = original.transformed(by: .init(scaleX: fit, y: fit))
  guard let photo = context.createCGImage(scaled, from: scaled.extent.integral) else { throw CutoutError.unreadable }

  let base = CIImage(cgImage: photo)
  let board = try? isolateBoard(in: photo, base: base)
  try Task.checkCancellation()
  let size = min(1, outputHeight / max(base.extent.width, base.extent.height))
  let preview = board ?? base.transformed(by: .init(scaleX: size, y: size), highQualityDownsample: true)
  guard let png = context.pngRepresentation(of: preview, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!) else { throw CutoutError.unreadable }
  return Cutout(png: png, ink: contrastingInk(for: preview), full: board == nil)
}

private func isolateBoard(in photo: CGImage, base: CIImage) throws -> CIImage? {
  let handler = VNImageRequestHandler(cgImage: photo)
  let request = VNGenerateForegroundInstanceMaskRequest()
  try handler.perform([request])
  guard let found = request.results?.first, !found.allInstances.isEmpty else { return nil }

  var best: Outline?
  for instance in found.allInstances {
    try Task.checkCancellation()
    guard let mask = try? found.generateScaledMaskForImage(forInstances: IndexSet(integer: instance), from: handler),
          let outline = measure(mask), !outline.touchesEdge, outline.score > (best?.score ?? 0) else { continue }
    best = outline
  }
  guard let board = best else { return nil }
  let lifted = base.applyingFilter("CIBlendWithMask", parameters: [
    kCIInputBackgroundImageKey: CIImage.empty(),
    kCIInputMaskImageKey: CIImage(cvPixelBuffer: board.mask),
  ])
  let scale = outputHeight / (board.top - board.bottom)
  let upright = CGAffineTransform(translationX: -board.centreX, y: -(base.extent.height - board.centreY))
    .concatenating(.init(rotationAngle: .pi / 2 + board.angle))
    .concatenating(.init(scaleX: scale, y: scale))
  let box = CGRect(
    x: board.left * scale - margin, y: board.bottom * scale - margin,
    width: (board.right - board.left) * scale + 2 * margin, height: outputHeight + 2 * margin
  ).integral
  return lifted.transformed(by: upright, highQualityDownsample: true).cropped(to: box)
}

private func measure(_ mask: CVPixelBuffer) -> Outline? {
  CVPixelBufferLockBaseAddress(mask, .readOnly)
  defer { CVPixelBufferUnlockBaseAddress(mask, .readOnly) }
  let width = CVPixelBufferGetWidth(mask), height = CVPixelBufferGetHeight(mask)
  let stride = CVPixelBufferGetBytesPerRow(mask)
  let format = CVPixelBufferGetPixelFormatType(mask)
  guard format == kCVPixelFormatType_OneComponent32Float || format == kCVPixelFormatType_OneComponent8,
        let pixels = CVPixelBufferGetBaseAddress(mask) else { return nil }

  func solid(_ x: Int, _ y: Int) -> Bool {
    let row = pixels.advanced(by: y * stride)
    if format == kCVPixelFormatType_OneComponent8 { return row.assumingMemoryBound(to: UInt8.self)[x] > 127 }
    return row.assumingMemoryBound(to: Float.self)[x] > 0.5
  }

  func eachBoardPixel(_ visit: (Double, Double) -> Void) {
    for y in 0..<height { for x in 0..<width where solid(x, y) { visit(Double(x), Double(y)) } }
  }

  var area = 0.0, sumX = 0.0, sumY = 0.0, edgePixels = 0.0
  eachBoardPixel { x, y in
    area += 1; sumX += x; sumY += y
    if x < 2 || y < 2 || x > Double(width - 3) || y > Double(height - 3) { edgePixels += 1 }
  }
  guard area > Double(width * height) * 0.01 else { return nil }
  let centreX = sumX / area, centreY = sumY / area

  var xx = 0.0, yy = 0.0, xy = 0.0
  eachBoardPixel { x, y in
    let dx = x - centreX, dy = y - centreY
    xx += dx * dx; yy += dy * dy; xy += dx * dy
  }
  var angle = 0.5 * atan2(2 * xy, xx - yy)
  if sin(angle) > 0 { angle += .pi }

  let alongX = cos(angle), alongY = sin(angle)
  var bottom = Double.infinity, top = -Double.infinity, left = Double.infinity, right = -Double.infinity, mirrored = 0.0
  eachBoardPixel { x, y in
    let dx = x - centreX, dy = y - centreY
    let along = dx * alongX + dy * alongY, across = dy * alongX - dx * alongY
    bottom = min(bottom, along); top = max(top, along); left = min(left, across); right = max(right, across)
    let mirrorX = Int((centreX + along * alongX + across * alongY).rounded()), mirrorY = Int((centreY + along * alongY - across * alongX).rounded())
    if mirrorX >= 0, mirrorY >= 0, mirrorX < width, mirrorY < height, solid(mirrorX, mirrorY) { mirrored += 1 }
  }

  let ratio = (top - bottom) / (right - left), fill = area / ((top - bottom) * (right - left)), symmetry = mirrored / area
  let isBoardShaped = (1.8...6.5).contains(ratio) && (0.55...0.95).contains(fill) && symmetry >= 0.85
  return Outline(
    mask: mask, angle: angle, centreX: centreX, centreY: centreY, bottom: bottom, top: top, left: left, right: right,
    score: isBoardShaped ? area * symmetry : 0, touchesEdge: edgePixels > 0.3 * (right - left)
  )
}

private func contrastingInk(for cutout: CIImage) -> Ink {
  let average = CIFilter.areaAverage()
  average.inputImage = cutout
  average.extent = cutout.extent
  guard let output = average.outputImage else { return .red }
  var pixel = [UInt8](repeating: 0, count: 4)
  CIContext(options: [.workingColorSpace: NSNull()]).render(
    output, toBitmap: &pixel, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: nil
  )
  let opacity = max(Double(pixel[3]) / 255, 0.01)
  let warmth = (Double(pixel[0]) - Double(pixel[2])) / opacity
  return warmth > 60 ? .blue : warmth < -40 ? .yellow : .red
}
