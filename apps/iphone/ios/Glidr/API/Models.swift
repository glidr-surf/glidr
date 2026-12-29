import Foundation

enum Ink: String, Codable, Sendable {
  case red, blue, yellow
}

enum BoardKind: String, Codable, CaseIterable, Sendable {
  case fish = "FISH", short = "SHORT", mid = "MID", log = "LOG", alt = "ALT", gun = "GUN"
}

struct StockSize: Decodable, Hashable, Sendable {
  let length, width, thickness: Double
  let volume: Double?

  init(from decoder: Decoder) throws {
    var values = try decoder.unkeyedContainer()
    length = try values.decode(Double.self)
    width = try values.decode(Double.self)
    thickness = try values.decode(Double.self)
    volume = try values.decodeIfPresent(Double.self)
  }
}

struct Board: Decodable, Hashable, Identifiable, Sendable {
  let id, name, shaper, shaperId: String
  let pending: Bool?
  let type: BoardKind
  let length, width, thickness, volume: Double?
  let stockSizes: [StockSize]?
  let constructions: [String]?
  let sourceUrl: String?
  var avgRating: Double?
  var opinionCount: Int
  var controversy: Double?
  var imageId, imagePath: String?
  var imageInk: Ink?
  var imageBy, imageByName: String?

  var photo: URL? {
    guard imageInk != nil, let imagePath, let imageId else { return nil }
    return Backend.file(imagePath, version: imageId)
  }
  var ink: Ink { imageInk ?? .red }
}

enum Owned: String, Codable, Sendable {
  case now, before, never
}

struct Opinion: Decodable, Hashable, Identifiable, Sendable {
  struct Photo: Decodable, Hashable, Sendable {
    let id, path: String
    let ink: Ink
    var url: URL { Backend.file(path, version: id) }
  }

  let id, boardId, userId, username: String
  let height, weight, text: String?
  let scores: [String: Double]
  let tags: [String: [String]]
  let votes, myVote: Int
  let photo: Photo?
  let fin: FinChoice?
  let owned: Owned?
  let isMine, isMySize, isFollowed: Bool

  var rating: Int { Int(scores["overall_rating"] ?? 0) }
  var construction: String? { tags["construction"]?.first }
}

struct BoardFacts: Decodable, Hashable, Sendable {
  struct BuyAgain: Decodable, Hashable, Sendable { let yes, asked: Int }

  let buyAgain: BuyAgain
  let rides: [String: [Double]]
  let waves: [String: Double]
  let lengths, fins, roles, conditions: [String]
}

struct Video: Decodable, Hashable, Identifiable, Sendable {
  let youtube, critic, about: String
  let minutes: Int

  var id: String { youtube }
}

struct Picture: Decodable, Hashable, Sendable {
  let id, path: String
  var url: URL { Backend.file(path, version: id) }
}

struct Angles: Decodable, Hashable, Sendable {
  let bottom, side: Picture?
}

struct FinChoice: Decodable, Hashable, Sendable {
  let id: String?
  let maker, name: String
  var pending: Bool?
}

struct Fin: Decodable, Hashable, Identifiable, Sendable {
  let id, maker, name: String
  let pending: Bool?
  let setups, systems, sizes: [String]
  let sourceUrl: String?
  var avgRating: Double?
  var opinionCount: Int
  let imageId, imagePath: String?
  let surfers: Int?

  var photo: URL? {
    guard let imagePath, let imageId else { return nil }
    return Backend.file(imagePath, version: imageId)
  }
  var choice: FinChoice { FinChoice(id: id, maker: maker, name: name, pending: pending) }
}

struct FinOpinion: Decodable, Identifiable, Sendable {
  let id, userId, username: String
  let height, weight, text: String?
  let rating: Int
  let isMine: Bool
}

struct FinPage: Decodable, Sendable {
  let fin: Fin
  let opinions: [FinOpinion]
  let boards: [Board]
}

struct BoardPage: Decodable, Sendable {
  let board: Board
  let angles: Angles
  let facts: BoardFacts
  let favouriteFins: [Fin]
  let opinions: [Opinion]
  let videos: [Video]
  let isWished: Bool
}

struct Comparison: Decodable, Sendable {
  struct Side: Decodable, Sendable {
    let board: Board
    let facts: BoardFacts
    let best: Opinion?
    let myRating: Int?
    let wins: [String]
  }
  struct Rider: Decodable, Sendable, Identifiable {
    let userId, username: String
    let height, weight: String?
    let ratings: [Int]
    var id: String { userId }
  }
  struct SameLitres: Decodable, Sendable {
    let litres: Int
    let sizes: [StockSize]
  }

  let sides: [Side]
  let isCallable: Bool
  let averages: [String: [Double?]?]
  let riddenBoth: [Rider]
  let sameLitres: SameLitres?
}

struct Surfer: Codable, Hashable, Identifiable, Sendable {
  let id, username: String
  let height, weight: String?
  let shareSize: Bool?
}

struct Newcomer: Decodable, Sendable {
  let id, username: String
  let height, weight: String?
  let isNew: Bool
  let shareSize: Bool?
  var surfer: Surfer { Surfer(id: id, username: username, height: height, weight: weight, shareSize: shareSize) }
}

struct SurferPage: Decodable, Sendable {
  struct Ridden: Decodable, Sendable, Identifiable {
    let board: Board
    let opinion: Opinion
    var id: String { opinion.id }
  }

  let surfer: Surfer
  let isFollowed: Bool
  let magic, upvotes, longest: Int
  let quiver: [Ridden]
  let wishlist: [Board]

  private enum CodingKeys: String, CodingKey { case surfer, isFollowed, magic, upvotes, longest, quiver = "rack", wishlist }
}

struct HomePage: Decodable, Sendable {
  struct Highlight: Decodable, Sendable {
    let board: Board
    let best: Opinion?
  }

  let highlights: [Highlight]
  let picks: [Board]
  let latest: [SurferPage.Ridden]
}

struct Shaper: Decodable, Hashable, Identifiable, Sendable {
  struct Stats: Decodable, Hashable, Sendable {
    let boardCount, opinionCount: Int
    let avgRating: Double?
  }

  let id, name: String
  let location, bio: String?
  var stats: Stats?
}
