import Foundation
import Security

struct Session: Codable, Sendable {
  let accessToken, refreshToken, userId: String
  let expiresAt: Date
}

enum Reads: Sendable {
  case fresh, saved
  case within(TimeInterval)

  @TaskLocal static var now = fresh
}

enum BackendError: Error {
  case notSaved
  case refused(status: Int, code: String)
  case unreachable
}

func feedback(_ error: Error, otherwise: String = "That didn't go through. Try again in a sec.") -> String {
  if case BackendError.refused(_, "P0001") = error {
    return "Glidr couldn't accept that text. Remove abusive language or personal details and try again."
  }
  return otherwise
}

actor Backend {
  static let shared = Backend()
  static let signedOut = Notification.Name("GlidrSignedOut")
  @TaskLocal static var account: String?
  private let connection: URLSession = {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.urlCache = nil
    return URLSession(configuration: configuration)
  }()

  private static let base = URL(string: setting("GlidrBackend"))!
  private static let key = setting("GlidrKey")
  private static let refreshBeforeExpiry: TimeInterval = 60

  private var session: Session?
  private var refreshing: Task<Session?, Error>?
  private var answers: [URL: (data: Data, at: Date)] = [:]
  private var asked: [URL: Task<Data, Error>] = [:]

  private init() {
    #if DEBUG
    if UserDefaults.standard.bool(forKey: "GlidrSignedOut") { Keychain.save(nil) }
    #endif
    let legacy = URL.cachesDirectory.appending(path: "answers")
    if FileManager.default.fileExists(atPath: legacy.path) {
      try? FileManager.default.removeItem(at: legacy)
      URLCache.shared.removeAllCachedResponses()
    }
    try? FileManager.default.removeItem(at: URL.temporaryDirectory.appending(path: "GlidrExports"))
    UserDefaults.standard.removeObject(forKey: "me")
    session = Keychain.load()
  }

  private static func setting(_ name: String) -> String {
    #if DEBUG
    if let override = UserDefaults.standard.string(forKey: name) { return override }
    #endif
    return Bundle.main.object(forInfoDictionaryKey: name) as! String
  }

  static func file(_ path: String, version: String) -> URL {
    base.appending(path: "storage/v1/object/public/images/\(path)").appending(queryItems: [.init(name: "v", value: version)])
  }

  var isSignedIn: Bool { session != nil }

  func read<Result: Decodable & Sendable>(_ path: String, _ query: [String: String?] = [:]) async throws -> Result {
    let request = makeRequest("rest/v1/\(path)", query)
    let url = request.url!
    switch Reads.now {
    case .saved:
      guard let data = answers[url]?.data ?? Self.savedFile(url, for: session).flatMap({ try? Data(contentsOf: $0) }) else { throw BackendError.notSaved }
      return try decode(data)
    case .within(let age):
      if let answer = answers[url], answer.at.timeIntervalSinceNow > -age { return try decode(answer.data) }
    case .fresh: break
    }
    return try decode(await ask(request, url))
  }

  private func ask(_ request: URLRequest, _ url: URL) async throws -> Data {
    if let task = asked[url] { return try await task.value }
    let task = Task { do { return try await send(request) } catch BackendError.unreachable { return try await send(request) } }
    asked[url] = task
    defer { if asked[url] == task { asked[url] = nil } }
    let data = try await task.value
    try Task.checkCancellation()
    guard asked[url] == task else { throw CancellationError() }
    answers[url] = (data, .now)
    if let file = Self.savedFile(url, for: session) { try? data.write(to: file, options: .atomic) }
    return data
  }

  func forgetAnswers() {
    for task in asked.values { task.cancel() }
    (answers, asked) = ([:], [:])
  }

  private static let folder: URL = {
    let folder = URL.cachesDirectory.appending(path: "guest-catalogue")
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder
  }()

  private static func savedFile(_ url: URL, for session: Session?) -> URL? {
    guard session == nil, ["shapers", "shaper_stats"].contains(url.lastPathComponent) else { return nil }
    return folder.appending(path: url.lastPathComponent)
  }

  private static func publishedShelf() async -> (data: Data, reply: Shelf.Reply)? {
    guard base.scheme == "https", let (data, response) = try? await URLSession.shared.data(from: URL(string: "https://glidr.surf/shelf.json")!),
          (response as? HTTPURLResponse)?.statusCode == 200, let reply: Shelf.Reply = try? decode(data) else { return nil }
    return (data, reply)
  }

  func shelf(after known: Shelf?) async throws -> Shelf {
    let reader = session?.userId
    let published = known == nil ? await Self.publishedShelf() : nil
    let data = try await send(makeRequest("rest/v1/rpc/shelf", ["p_known": known?.version ?? published?.reply.version, "p_pending": "true"]))
    guard reader == session?.userId else { throw CancellationError() }
    let reply: Shelf.Reply = try decode(data)
    if session == nil {
      if let lists = reply.boards != nil ? data : published?.data { try? lists.write(to: Self.folder.appending(path: "shelf"), options: .atomic) }
      try? JSONEncoder().encode(reply.scores).write(to: Self.folder.appending(path: "scores"), options: .atomic)
    }
    guard var boards = reply.boards ?? known?.boards ?? published?.reply.boards, var fins = reply.fins ?? known?.fins ?? published?.reply.fins else { throw BackendError.notSaved }
    if reply.boards == nil { boards.removeAll { $0.pending == true } }
    if reply.fins == nil { fins.removeAll { $0.pending == true } }
    if let pending = reply.pending {
      boards += pending.boards
      fins += pending.fins
    }
    return Shelf(version: reply.version, boards: boards, fins: fins, scores: reply.scores)
  }

  nonisolated static func savedShelf() async -> Shelf? {
    guard let data = try? Data(contentsOf: folder.appending(path: "shelf")), let reply: Shelf.Reply = try? decode(data), let boards = reply.boards, let fins = reply.fins else { return nil }
    let scores = (try? Data(contentsOf: folder.appending(path: "scores"))).flatMap { try? JSONDecoder().decode(Shelf.Scores.self, from: $0) }
    return Shelf(version: reply.version, boards: boards, fins: fins, scores: scores ?? reply.scores)
  }

  func run(_ name: String, _ arguments: some Encodable & Sendable) async throws {
    _ = try await send(makeRequest("rest/v1/rpc/\(name)", method: "POST", json: arguments))
  }

  func call<Result: Decodable & Sendable>(_ name: String, _ arguments: some Encodable & Sendable) async throws -> Result {
    try decode(await send(makeRequest("rest/v1/rpc/\(name)", method: "POST", json: arguments)))
  }

  func upsert(_ table: String, _ row: some Encodable & Sendable, onConflict: String, keepsOld: Bool = false) async throws {
    var request = makeRequest("rest/v1/\(table)", ["on_conflict": onConflict], method: "POST", json: row)
    request.setValue("return=minimal,resolution=\(keepsOld ? "ignore" : "merge")-duplicates", forHTTPHeaderField: "Prefer")
    _ = try await send(request)
  }

  func update(_ table: String, _ changes: some Encodable & Sendable, where filters: [String: String?]) async throws {
    _ = try await send(makeRequest("rest/v1/\(table)", filters, method: "PATCH", json: changes))
  }

  func delete(_ table: String, where filters: [String: String?]) async throws {
    _ = try await send(makeRequest("rest/v1/\(table)", filters, method: "DELETE"))
  }

  func upload(_ data: Data, to path: String, type: String) async throws {
    var request = makeRequest("storage/v1/object/images/\(path)", method: "POST")
    request.setValue(type, forHTTPHeaderField: "Content-Type")
    request.setValue("true", forHTTPHeaderField: "x-upsert")
    request.setValue("max-age=0", forHTTPHeaderField: "Cache-Control")
    request.httpBody = data
    _ = try await send(request)
  }

  func accountExport() async throws -> Data {
    try await send(makeRequest("rest/v1/rpc/export_account", method: "POST", json: [String: String]()))
  }

  func exportPhoto(_ path: String, bucket: String) async throws -> Data {
    try await send(makeRequest("storage/v1/object/\(bucket)/\(path)"))
  }

  func deleteFiles(_ paths: [String], bucket: String) async throws {
    _ = try await send(makeRequest("storage/v1/object/\(bucket)", method: "DELETE", json: ["prefixes": paths]))
  }

  func deleteFiles(in folder: String) async throws {
    struct File: Decodable { let name: String }
    let files: [File] = try decode(await send(makeRequest("storage/v1/object/list/images", method: "POST", json: ["prefix": folder])))
    guard !files.isEmpty else { return }
    _ = try await send(makeRequest("storage/v1/object/images", method: "DELETE", json: ["prefixes": files.map { "\(folder)/\($0.name)" }]))
  }

  func sendCode(to email: String) async throws {
    struct Body: Encodable { let email: String; let create_user = true }
    _ = try await deliver(makeRequest("auth/v1/otp", method: "POST", json: Body(email: email)), as: nil)
  }

  func signIn(email: String, code: String) async throws {
    keep(try await newSession("verify", [:], ["email": email, "token": code, "type": "email"]))
  }

  func signOut() async {
    if let account = Self.account, account != session?.userId { return }
    let old = session
    keep(nil)
    if let old { _ = try? await deliver(makeRequest("auth/v1/logout", ["scope": "local"], method: "POST"), as: old) }
  }

  private func send(_ request: URLRequest) async throws -> Data {
    let id = session?.userId
    if let account = Self.account, account != id { throw CancellationError() }
    let current = try await currentSession()
    guard current?.userId == id else { throw CancellationError() }
    let data = try await deliver(request, as: current)
    guard session?.userId == id else { throw CancellationError() }
    return data
  }

  private func currentSession() async throws -> Session? {
    guard let session, session.expiresAt.timeIntervalSinceNow < Self.refreshBeforeExpiry else { return session }
    let task = refreshing ?? Task { try await refresh(session) }
    refreshing = task
    defer { refreshing = nil }
    return try await task.value
  }

  private func refresh(_ expiring: Session) async throws -> Session? {
    do {
      let next = try await newSession("token", ["grant_type": "refresh_token"], ["refresh_token": expiring.refreshToken])
      if session?.refreshToken == expiring.refreshToken { keep(next) }
    } catch BackendError.refused(let status, _) where (400..<500).contains(status) && status != 429 {
      if session?.refreshToken == expiring.refreshToken { keep(nil) }
    } catch where expiring.expiresAt > .now {
      return session
    }
    return session
  }

  private func newSession(_ route: String, _ query: [String: String?], _ body: [String: String]) async throws -> Session {
    struct Reply: Decodable {
      struct User: Decodable { let id: String }
      let accessToken, refreshToken: String
      let expiresIn: Double
      let user: User
    }
    let reply: Reply = try decode(await deliver(makeRequest("auth/v1/\(route)", query, method: "POST", json: body), as: nil))
    return Session(accessToken: reply.accessToken, refreshToken: reply.refreshToken, userId: reply.user.id, expiresAt: .now + reply.expiresIn)
  }

  private func keep(_ next: Session?) {
    let changed = session?.userId != next?.userId
    if changed { forgetAnswers() }
    session = next
    Keychain.save(next)
    if changed && next == nil { NotificationCenter.default.post(name: Self.signedOut, object: nil) }
  }

  private func makeRequest(_ path: String, _ query: [String: String?] = [:], method: String = "GET") -> URLRequest {
    var parts = URLComponents(url: Self.base.appending(path: path), resolvingAgainstBaseURL: false)!
    let items = query.compactMap { name, value in value.map { URLQueryItem(name: name, value: $0) } }
    if !items.isEmpty {
      parts.queryItems = items
      parts.percentEncodedQuery = parts.percentEncodedQuery?.replacing("+", with: "%2B")
    }
    var request = URLRequest(url: parts.url!)
    request.httpMethod = method
    return request
  }

  private func makeRequest(_ path: String, _ query: [String: String?] = [:], method: String, json: some Encodable) -> URLRequest {
    var request = makeRequest(path, query, method: method)
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try? JSONEncoder().encode(json)
    return request
  }

  private func deliver(_ original: URLRequest, as session: Session?) async throws -> Data {
    var request = original
    request.setValue(Self.key, forHTTPHeaderField: "apikey")
    if let session { request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization") }
    guard let (data, response) = try? await connection.data(for: request), let status = (response as? HTTPURLResponse)?.statusCode else {
      try Task.checkCancellation()
      throw BackendError.unreachable
    }
    if (200..<300).contains(status) { return data }
    let reply = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    throw BackendError.refused(status: status, code: "\(reply?["error_code"] ?? reply?["code"] ?? "")")
  }

  private func decode<Result: Decodable>(_ data: Data) throws -> Result { try Self.decode(data) }

  private static func decode<Result: Decodable>(_ data: Data) throws -> Result {
    let decoder = JSONDecoder()
    decoder.keyDecodingStrategy = .convertFromSnakeCase
    return try decoder.decode(Result.self, from: data)
  }
}

private enum Keychain {
  private static var item: [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "surf.glidr.app", kSecAttrAccount: "session"] }

  static func load() -> Session? {
    var found: CFTypeRef?
    SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
    return (found as? Data).flatMap { try? JSONDecoder().decode(Session.self, from: $0) }
  }

  static func save(_ session: Session?) {
    SecItemDelete(item as CFDictionary)
    guard let data = try? session.map(JSONEncoder().encode) else { return }
    SecItemAdd(item.merging([kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlock]) { $1 } as CFDictionary, nil)
  }
}
