import Foundation

enum BoardOrder: String, CaseIterable, Sendable {
  case talked, rated, controversial

  var label: String {
    switch self {
    case .talked: "Most opinions"
    case .rated: "Best rated"
    case .controversial: "Controversial"
    }
  }

  fileprivate var columns: String {
    switch self {
    case .talked: "opinion_count.desc,avg_rating.desc.nullslast,image_ink.asc.nullslast,name,id"
    case .rated: "avg_rating.desc.nullslast,opinion_count.desc,name,id"
    case .controversial: "controversy.desc.nullslast,opinion_count.desc,name,id"
    }
  }
}

enum Glidr {
  static let pageSize = 60
  private static let backend = Backend.shared

  static func boards(search: String = "", type: BoardKind? = nil, sizes: Sizes = [:], shaperId: String? = nil, order: BoardOrder = .talked, offset: Int = 0, limit: Int = pageSize) async throws -> [Board] {
    let spans = sizes.map { measure, span in ("p_\(measure.rawValue)", span.query as String?) }
    return try await backend.read("rpc/find_boards", [
      "p_search": search.isEmpty ? nil : search,
      "type": type.map { "eq.\($0.rawValue)" },
      "shaper_id": shaperId.map { "eq.\($0)" },
      "order": order.columns,
      "offset": String(offset),
      "limit": String(limit),
    ].merging(spans) { $1 })
  }

  static func home(seed: String) async throws -> HomePage {
    try await backend.read("rpc/home_page", ["p_seed": seed])
  }

  static func boardPage(_ id: String) async throws -> BoardPage? {
    try await backend.read("rpc/board_page", ["p_board_id": id])
  }

  static func comparison(_ left: String, _ right: String) async throws -> Comparison? {
    try await backend.read("rpc/compare_page", ["p_left": left, "p_right": right])
  }

  static func surferPage(_ id: String) async throws -> SurferPage? {
    try await backend.read("rpc/surfer_page", ["p_user_id": id])
  }

  static func nextBoards() async throws -> [Board] {
    try await backend.read("rpc/next_boards")
  }

  static func shapers() async throws -> [Shaper] {
    struct Row: Decodable, Sendable { let shaperId: String; let boardCount, opinionCount: Int; let avgRating: Double? }
    async let shapers: [Shaper] = backend.read("shapers", ["select": "id,name,location,bio", "status": "eq.approved", "order": "name"])
    async let rows: [Row] = backend.read("shaper_stats", ["select": "shaper_id,board_count,opinion_count,avg_rating"])
    let stats = Dictionary(uniqueKeysWithValues: try await rows.map { ($0.shaperId, Shaper.Stats(boardCount: $0.boardCount, opinionCount: $0.opinionCount, avgRating: $0.avgRating)) })
    return try await shapers.map { shaper in
      var shaper = shaper
      shaper.stats = stats[shaper.id]
      return shaper
    }
  }

  static func addBoard(name: String, shaper: String, type: BoardKind) async throws -> String {
    try await backend.call("add_board", ["p_name": name, "p_shaper": shaper, "p_type": type.rawValue])
  }

  static func fins(search: String = "", setup: String? = nil, offset: Int = 0, limit: Int = pageSize) async throws -> [Fin] {
    try await backend.read("rpc/find_fins", [
      "p_search": search.isEmpty ? nil : search,
      "setups": setup.map { "cs.{\"\($0)\"}" },
      "order": "opinion_count.desc,rider_count.desc,avg_rating.desc.nullslast,id",
      "offset": String(offset),
      "limit": String(limit),
    ])
  }

  static func finPage(_ id: String) async throws -> FinPage? {
    try await backend.read("rpc/fin_page", ["p_fin_id": id])
  }

  static func addFin(_ fin: FinChoice) async throws -> String {
    try await backend.call("add_fin", ["p_maker": fin.maker, "p_name": fin.name])
  }

  static func rateFin(_ id: String, by userId: String, rating: Int, text: String?, keepText: Bool) async throws {
    struct Row: Encodable { let fin_id, user_id: String; let rating: Int; let text: SentAsNull<String>? }
    let row = Row(fin_id: id, user_id: userId, rating: rating, text: text == nil && keepText ? nil : SentAsNull(wrappedValue: text))
    try await backend.upsert("fin_opinions", row, onConflict: "fin_id,user_id")
  }

  static func deleteFinOpinion(_ id: String) async throws {
    try await backend.delete("fin_opinions", where: ["id": "eq.\(id)"])
  }

  static func post(_ draft: Draft, on board: Board, keepRest: Bool) async throws {
    struct Body: Encodable {
      let p_board_id: String
      @SentAsNull var p_text: String?
      let p_scores: [String: Double]
      let p_tags: [String: [String]]
      let p_keep_rest: Bool
      @SentAsNull var p_owned: Owned?
    }
    var tags = draft.tags
    if let fin = draft.favouriteFin {
      let id = if let id = fin.id { id } else { try await addFin(fin) }
      tags["fin"] = [id]
    }
    let opinionId: String = try await backend.call("save_opinion", Body(
      p_board_id: board.id, p_text: draft.savedText, p_scores: draft.scores, p_tags: tags, p_keep_rest: keepRest, p_owned: draft.owned
    ))
    switch draft.photo {
    case .none, .saved: break
    case .new(let cutout):
      guard board.pending != true else { return }
      let path = "opinion/\(opinionId)/\(Int(Date.now.timeIntervalSince1970 * 1000)).png"
      try await backend.upload(cutout.png, to: path, type: "image/png")
      try await backend.run("save_image", ["p_owner_type": "opinion", "p_owner_id": opinionId, "p_path": path, "p_ink": cutout.ink.rawValue])
    case .removed: try await removePhoto(from: opinionId)
    }
  }

  static func vote(_ vote: Int, on opinionId: String, by userId: String) async throws {
    struct Row: Encodable { let opinion_id, user_id: String; let vote: Int }
    if vote == 0 {
      try await backend.delete("opinion_votes", where: ["opinion_id": "eq.\(opinionId)", "user_id": "eq.\(userId)"])
    } else {
      try await backend.upsert("opinion_votes", Row(opinion_id: opinionId, user_id: userId, vote: vote), onConflict: "opinion_id,user_id")
    }
  }

  static func setOwned(_ owned: Owned, _ opinionId: String) async throws {
    try await backend.update("opinions", ["owned": owned], where: ["id": "eq.\(opinionId)"])
  }

  static func setWished(_ isWished: Bool, _ boardId: String, by userId: String) async throws {
    if isWished {
      try await backend.upsert("wishes", ["user_id": userId, "board_id": boardId], onConflict: "user_id,board_id", keepsOld: true)
    } else {
      try await backend.delete("wishes", where: ["user_id": "eq.\(userId)", "board_id": "eq.\(boardId)"])
    }
  }

  static func setFollowing(_ follows: Bool, _ surferId: String, by userId: String) async throws {
    if follows {
      try await backend.upsert("follows", ["follower_id": userId, "following_id": surferId], onConflict: "follower_id,following_id")
    } else {
      try await backend.delete("follows", where: ["follower_id": "eq.\(userId)", "following_id": "eq.\(surferId)"])
    }
  }

  static func deleteOpinion(_ id: String) async throws {
    try await removePhoto(from: id)
    try await backend.delete("opinions", where: ["id": "eq.\(id)"])
  }

  static func join() async throws -> Newcomer {
    try await backend.call("join_glidr", [String: String]())
  }

  static func update(_ id: String, username: String, height: String, weight: String, shareSize: Bool) async throws {
    struct Changes: Encodable { let username, height, weight: String; let share_size: Bool }
    let changes = Changes(username: username, height: height, weight: weight, share_size: shareSize)
    try await backend.update("profiles", changes, where: ["id": "eq.\(id)"])
  }

  enum ReportKind: String, Sendable { case board, fin, surfer }

  static func reportContent(_ kind: ReportKind, id: String, reason: String) async throws {
    try await backend.run("report_content", ["p_kind": kind.rawValue, "p_id": id, "p_reason": reason])
  }

  static func setBlocked(_ id: String, blocked: Bool) async throws {
    struct Body: Encodable { let p_id: String; let p_blocked: Bool }
    try await backend.run("set_blocked", Body(p_id: id, p_blocked: blocked))
  }

  struct BlockedSurfer: Decodable, Identifiable, Sendable { let id, username: String }

  static func getBlocked() async throws -> [BlockedSurfer] {
    try await backend.call("blocked_surfers", [String: String]())
  }

  private static func removePhoto(from opinionId: String) async throws {
    try await backend.delete("images", where: ["owner_type": "eq.opinion", "owner_id": "eq.\(opinionId)"])
    try await backend.deleteFiles(in: "opinion/\(opinionId)")
  }
}

@propertyWrapper
struct SentAsNull<Value: Encodable & Sendable>: Encodable, Sendable {
  let wrappedValue: Value?

  func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()
    try container.encode(wrappedValue)
  }
}
