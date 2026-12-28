import Foundation

struct Shelf: Sendable {
  struct Reply: Decodable, Sendable {
    let version: String
    let boards: [Board]?
    let fins: [Fin]?
    let scores: Scores
    struct Pending: Decodable, Sendable { let boards: [Board]; let fins: [Fin] }
    let pending: Pending?
  }
  struct Scores: Codable, Sendable {
    struct Score: Codable, Sendable {
      let avgRating: Double?
      let opinionCount: Int
      let controversy: Double?
      let imageId, imagePath: String?
      let imageInk: Ink?
      let imageBy, imageByName: String?
    }
    let boards, fins: [String: Score]
  }

  let version: String
  let boards: [Board]
  let fins: [Fin]
  private let boardNames, finNames: [[CChar]]

  init(version: String, boards: [Board], fins: [Fin], scores: Scores) {
    self.version = version
    self.boards = Self.ranked(boards.map { board in
      guard board.pending != true else { return board }
      var board = board
      let score = scores.boards[board.id]
      (board.avgRating, board.opinionCount, board.controversy) = (score?.avgRating, score?.opinionCount ?? 0, score?.controversy)
      if score?.imageBy != nil || board.imageBy != nil {
        (board.imageId, board.imagePath, board.imageInk) = (score?.imageId, score?.imagePath, score?.imageInk)
        (board.imageBy, board.imageByName) = (score?.imageBy, score?.imageByName)
      }
      return board
    }) { ($0.opinionCount, $0.avgRating ?? 0) }
    self.fins = Self.ranked(fins.map { fin in
      guard fin.pending != true else { return fin }
      var fin = fin
      let score = scores.fins[fin.id]
      (fin.avgRating, fin.opinionCount) = (score?.avgRating, score?.opinionCount ?? 0)
      return fin
    }) { ($0.opinionCount, $0.avgRating ?? 0) }
    boardNames = self.boards.map { Self.findable($0.name, $0.shaper) }
    finNames = self.fins.map { Self.findable($0.maker, $0.name) }
  }

  private static func ranked<Thing>(_ things: [Thing], by rank: (Thing) -> (Int, Double)) -> [Thing] {
    things.enumerated().sorted { one, other in
      let (left, right) = (rank(one.element), rank(other.element))
      return left != right ? left > right : one.offset < other.offset
    }.map(\.element)
  }

  func board(_ id: String) -> Board? { boards.first { $0.id == id } }
  func fin(_ id: String) -> Fin? { fins.first { $0.id == id } }

  func boards(search: String = "", type: BoardKind? = nil, sizes: Sizes = [:], shaperId: String? = nil, order: BoardOrder = .talked) -> [Board] {
    let words = Self.words(search)
    let found = zip(boards, boardNames).compactMap { board, name in
      (type == nil || board.type == type) && (shaperId == nil || board.shaperId == shaperId) && Self.matches(name, words) && Self.fits(board, sizes) ? board : nil
    }
    return switch order {
    case .talked: found
    case .rated: Self.ranked(found) { (0, $0.avgRating ?? 0) }
    case .controversial: Self.ranked(found) { (0, $0.controversy ?? 0) }
    }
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
