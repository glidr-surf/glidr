import Foundation
import Security

struct Session: Codable, Sendable {
  let accessToken, refreshToken, userId: String
  let expiresAt: Date
}

enum BackendError: Error {
  case refused(status: Int, code: String)
  case unreachable
}

actor Backend {
  static let shared = Backend()

  private static let base = URL(string: setting("GlidrBackend"))!
  private static let key = setting("GlidrKey")
  private static let refreshBeforeExpiry: TimeInterval = 60

  private var session: Session?
  private var refreshing: Task<Session?, Error>?

  private init() {
    #if DEBUG
    if UserDefaults.standard.bool(forKey: "GlidrSignedOut") { Keychain.save(nil) }
    #endif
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
    do { return try decode(await send(request)) } catch BackendError.unreachable { return try decode(await send(request)) }
  }

  func run(_ name: String, _ arguments: some Encodable & Sendable) async throws {
    _ = try await send(makeRequest("rest/v1/rpc/\(name)", method: "POST", json: arguments))
  }

  func call<Result: Decodable & Sendable>(_ name: String, _ arguments: some Encodable & Sendable) async throws -> Result {
    try decode(await send(makeRequest("rest/v1/rpc/\(name)", method: "POST", json: arguments)))
  }

  func upsert(_ table: String, _ row: some Encodable & Sendable, onConflict: String) async throws {
    var request = makeRequest("rest/v1/\(table)", ["on_conflict": onConflict], method: "POST", json: row)
    request.setValue("return=minimal,resolution=merge-duplicates", forHTTPHeaderField: "Prefer")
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
    request.setValue("max-age=31536000", forHTTPHeaderField: "Cache-Control")
    request.httpBody = data
    _ = try await send(request)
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
    let old = session
    keep(nil)
    if let old { _ = try? await deliver(makeRequest("auth/v1/logout", ["scope": "local"], method: "POST"), as: old) }
  }

  private func send(_ request: URLRequest) async throws -> Data {
    try await deliver(request, as: currentSession())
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
    session = next
    Keychain.save(next)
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
    guard let (data, response) = try? await URLSession.shared.data(for: request), let status = (response as? HTTPURLResponse)?.statusCode else {
      try Task.checkCancellation()
      throw BackendError.unreachable
    }
    if (200..<300).contains(status) { return data }
    let reply = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    throw BackendError.refused(status: status, code: "\(reply?["error_code"] ?? reply?["code"] ?? "")")
  }

  private func decode<Result: Decodable>(_ data: Data) throws -> Result {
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
