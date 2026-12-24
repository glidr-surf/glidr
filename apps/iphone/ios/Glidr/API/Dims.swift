import Foundation

struct Dims: Equatable, Sendable {
  var length, width, thickness, volume: Double?

  private static let glyphs: [String: Character] = ["1/2": "½", "1/4": "¼", "3/4": "¾", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞"]
  private static let values = Dictionary(uniqueKeysWithValues: glyphs.map { text, glyph in (glyph, amount(text)) })

  static func inches(_ value: Double) -> String {
    var whole = Int(value + 1e-6)
    var top = Int(((value - Double(whole)) * 16).rounded()), bottom = 16
    if top == 16 { whole += 1; top = 0 }
    while top > 0, top.isMultiple(of: 2) { top /= 2; bottom /= 2 }
    if top == 0 { return "\(whole)" }
    return whole == 0 ? "\(top)/\(bottom)" : "\(whole) \(top)/\(bottom)"
  }

  static func fraction(_ value: Double) -> String {
    let text = inches(value)
    guard let part = text.split(separator: " ").last, let glyph = glyphs[String(part)] else { return text }
    return text.dropLast(part.count).trimmingCharacters(in: .whitespaces) + String(glyph)
  }

  static func feet(_ length: Double) -> String {
    "\(Int(length / 12))'\(fraction(length.truncatingRemainder(dividingBy: 12)))"
  }

  static func number(_ value: Double) -> String {
    value.formatted(.number.precision(.fractionLength(0...2)).grouping(.never).locale(.init(identifier: "en_GB")))
  }

  static func range(_ sizes: [StockSize]?, _ value: (StockSize) -> Double?, format: (Double) -> String) -> String? {
    let values = (sizes ?? []).compactMap(value)
    guard let low = values.min(), let high = values.max() else { return nil }
    return low == high ? format(low) : "\(format(low)) to \(format(high))"
  }

  var description: String {
    let outline = [length.map(Self.feet), width.map(Self.fraction), thickness.map(Self.fraction)].compactMap(\.self).joined(separator: " × ")
    return [outline, volume.map { "\(Self.number($0)) L" } ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")
  }

  init(_ size: StockSize) {
    (length, width, thickness, volume) = (size.length, size.width, size.thickness, size.volume)
  }

  init(_ board: Board) {
    (length, width, thickness, volume) = (board.length, board.width, board.thickness, board.volume)
  }

  init(text: String) {
    var outline = text
    if let litres = text.firstMatch(of: /([\d.]+)\s*[lL]\b/) {
      volume = Double(litres.1)
      outline.removeSubrange(litres.range)
    }
    var parts = outline.split(whereSeparator: { "xX×".contains($0) })
      .map { $0.filter { !",·".contains($0) }.trimmingCharacters(in: .whitespaces) }
      .filter { !$0.isEmpty }
    if let first = parts.first, let long = first.firstMatch(of: /(\d+)\s*['’]\s*(.*)/) {
      length = Double(long.1)! * 12 + Self.amount(String(long.2))
      parts.removeFirst()
    }
    if let wide = parts.first { width = Self.amount(wide) }
    if parts.count > 1 { thickness = Self.amount(parts[1]) }
    if [length, width, thickness, volume].compactMap(\.self).contains(where: { $0 <= 0 }) { (length, width, thickness, volume) = (nil, nil, nil, nil) }
  }

  private static func amount(_ text: String) -> Double {
    text.reduce(into: "") { spaced, character in spaced += "½¼¾⅛⅜⅝⅞".contains(character) ? " \(values[character]!)" : String(character) }
      .split(whereSeparator: { " \"”".contains($0) })
      .reduce(0) { sum, piece in
        let numbers = piece.split(separator: "/").compactMap { Double($0) }
        guard let top = numbers.first else { return -.infinity }
        return sum + top / (numbers.count > 1 ? numbers[1] : 1)
      }
  }
}
