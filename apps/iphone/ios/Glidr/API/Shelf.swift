import Foundation

struct Shelf: Sendable {
  struct Reply: Decodable, Sendable { let version: String; let boards: [Board]?; let fins: [Fin]? }

  let version: String
  let boards: [Board]
  let fins: [Fin]
  private let boardNames, finNames: [[CChar]]

  init?(_ reply: Reply) {
    guard let boards = reply.boards, let fins = reply.fins else { return nil }
    (version, self.boards, self.fins) = (reply.version, boards, fins)
    boardNames = boards.map { Self.findable($0.name, $0.shaper) }
    finNames = fins.map { Self.findable($0.maker, $0.name) }
  }

  func board(_ id: String) -> Board? { boards.first { $0.id == id } }
  func fin(_ id: String) -> Fin? { fins.first { $0.id == id } }

  func boards(search: String = "", type: BoardKind? = nil, sizes: Sizes = [:], shaperId: String? = nil, order: BoardOrder = .talked) -> [Board] {
    let words = Self.words(search)
    let found = zip(boards, boardNames).compactMap { board, name in
      (type == nil || board.type == type) && (shaperId == nil || board.shaperId == shaperId) && Self.matches(name, words) && Self.fits(board, sizes) ? board : nil
    }
    let rank: (Board) -> Double
    switch order {
    case .talked: return found
    case .rated: rank = { $0.avgRating ?? 0 }
    case .controversial: rank = { $0.controversy ?? 0 }
    }
    return found.enumerated().sorted { one, other in
      let (left, right) = (rank(one.element), rank(other.element))
      return left != right ? left > right : one.offset < other.offset
    }.map(\.element)
  }

  func fins(search: String = "", setup: String? = nil) -> [Fin] {
    let words = Self.words(search)
    return zip(fins, finNames).compactMap { fin, name in (setup == nil || fin.setups.contains(setup!)) && Self.matches(name, words) ? fin : nil }
  }

  private static func matches(_ name: [CChar], _ words: [[CChar]]) -> Bool { words.allSatisfy { strstr(name, $0) != nil } }

  private static func words(_ text: String) -> [[CChar]] { plain(text).split(separator: " ").map { Array(String($0).utf8CString) } }

  private static func findable(_ first: String, _ second: String) -> [CChar] {
    Array("\(plain("\(first) \(second)")) \(plain(first + second).replacing(" ", with: ""))".utf8CString)
  }

  private static func plain(_ text: String) -> String {
    String(text.lowercased().folding(options: .diacriticInsensitive, locale: Locale(identifier: "en_GB")).compactMap { letter in
      letter == "-" || letter == "/" ? " " : letter.isASCII && (letter.isLetter || letter.isNumber || letter == " ") ? letter : nil
    })
  }

  private static func fits(_ board: Board, _ wanted: Sizes) -> Bool {
    guard !wanted.isEmpty else { return true }
    let own = (board.length, board.width, board.thickness, board.volume)
    let stock = (board.stockSizes ?? []).map { (Optional($0.length), Optional($0.width), Optional($0.thickness), $0.volume) }
    return (stock.isEmpty ? [own] : stock).contains { size in
      wanted.allSatisfy { measure, span in
        let value = switch measure { case .length: size.0; case .width: size.1; case .thickness: size.2; case .volume: size.3 }
        guard let value = value.map({ ($0 * 16).rounded() / 16 }) else { return false }
        return value >= span.from ?? -.infinity && value <= span.to ?? .infinity
      }
    }
  }
}
