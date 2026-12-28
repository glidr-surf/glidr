import Foundation

private struct AccountPhotos: Decodable, Sendable {
  let photos, legacyPhotos: [String]

  var albums: [(bucket: String, folder: String, paths: [String])] {
    [("images", "photos", photos), ("board-images", "legacy-photos", legacyPhotos)]
  }
}

extension Glidr {
  static func exportAccount() async throws -> URL {
    let backend = Backend.shared
    let account = try await backend.accountExport()
    let decoder = JSONDecoder()
    decoder.keyDecodingStrategy = .convertFromSnakeCase
    let photos = try decoder.decode(AccountPhotos.self, from: account)
    let directory = FileManager.default.temporaryDirectory.appending(path: "GlidrExports/\(UUID().uuidString)", directoryHint: .isDirectory)
    let url = directory.appending(path: "glidr.zip")
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    do {
      try Data().write(to: url, options: [.withoutOverwriting, .completeFileProtection])
      let file = try FileHandle(forWritingTo: url)
      defer { try? file.close() }
      var zip = StoredZIP(file: file)
      try zip.add("account.json", account)
      let safe = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()")
      for (bucket, folder, paths) in photos.albums {
        for path in paths {
          try Task.checkCancellation()
          let segments = path.components(separatedBy: "/")
          guard !segments.contains(where: { $0 == "." || $0 == ".." || $0.isEmpty }) else { throw CocoaError(.fileReadInvalidFileName) }
          let name = try segments.map { segment in
            guard let name = segment.addingPercentEncoding(withAllowedCharacters: safe) else { throw CocoaError(.fileReadInvalidFileName) }
            return name
          }.joined(separator: "/")
          try zip.add("\(folder)/\(name)", await backend.exportPhoto(path, bucket: bucket))
        }
      }
      try zip.finish()
      try Task.checkCancellation()
      return url
    } catch {
      try? FileManager.default.removeItem(at: directory)
      throw error
    }
  }

  static func eraseAccount() async throws {
    let backend = Backend.shared
    let photos: AccountPhotos = try await backend.call("begin_account_deletion", [String: String]())
    for (bucket, _, paths) in photos.albums {
      for i in stride(from: 0, to: paths.count, by: 100) {
        try await backend.deleteFiles(Array(paths[i..<min(i + 100, paths.count)]), bucket: bucket)
      }
    }
    try await backend.run("delete_account", [String: String]())
    await backend.signOut()
  }
}

private extension Data {
  mutating func little<T: FixedWidthInteger>(_ value: T) {
    Swift.withUnsafeBytes(of: value.littleEndian) { append(contentsOf: $0) }
  }
}

private struct StoredZIP {
  let file: FileHandle
  private var directory = Data()
  private var count: UInt64 = 0
  private var offset: UInt64 = 0
  private static let limit = UInt64(UInt32.max)
  private static let crcs: [UInt32] = (0..<256).map { byte in
    var crc = UInt32(byte)
    for _ in 0..<8 { crc = (crc >> 1) ^ (crc & 1 == 0 ? 0 : 0xedb88320) }
    return crc
  }

  init(file: FileHandle) { self.file = file }

  mutating func add(_ name: String, _ bytes: Data) throws {
    let path = name.utf8, size = UInt64(bytes.count)
    guard let length = UInt16(exactly: path.count) else { throw CocoaError(.fileWriteInvalidFileName) }
    let crc = bytes.withUnsafeBytes { (raw: UnsafeRawBufferPointer) -> UInt32 in
      var crc = UInt32.max
      for byte in raw { crc = (crc >> 8) ^ Self.crcs[Int(UInt8(truncatingIfNeeded: crc) ^ byte)] }
      return ~crc
    }
    let entryOffset = offset
    for central in [false, true] {
      var header = Data()
      let bigSize = size >= Self.limit, bigOffset = central && entryOffset >= Self.limit
      let extra = UInt16((bigSize ? 16 : 0) + (bigOffset ? 8 : 0))
      header.little(UInt32(central ? 0x02014b50 : 0x04034b50))
      if central { header.little(UInt16(45)) }
      header.little(UInt16(extra > 0 ? 45 : 20)); header.little(UInt16(0x800))
      header.little(UInt16(0)); header.little(UInt16(0)); header.little(UInt16(33))
      header.little(crc); header.little(UInt32(clamping: size)); header.little(UInt32(clamping: size))
      header.little(length); header.little(extra > 0 ? extra + 4 : 0)
      if central {
        header.little(UInt16(0)); header.little(UInt16(0)); header.little(UInt16(0))
        header.little(UInt32(0)); header.little(UInt32(clamping: entryOffset))
      }
      header.append(contentsOf: path)
      if extra > 0 {
        header.little(UInt16(1)); header.little(extra)
        if bigSize { header.little(size); header.little(size) }
        if bigOffset { header.little(entryOffset) }
      }
      if central { directory.append(header) } else {
        try file.write(contentsOf: header)
        try file.write(contentsOf: bytes)
        offset += UInt64(header.count) + size
      }
    }
    count += 1
  }

  func finish() throws {
    let size = UInt64(directory.count)
    try file.write(contentsOf: directory)
    var end = Data()
    if count >= UInt16.max || size >= Self.limit || offset >= Self.limit {
      end.little(UInt32(0x06064b50)); end.little(UInt64(44)); end.little(UInt16(45)); end.little(UInt16(45))
      end.little(UInt32(0)); end.little(UInt32(0)); end.little(count); end.little(count); end.little(size); end.little(offset)
      end.little(UInt32(0x07064b50)); end.little(UInt32(0)); end.little(offset + size); end.little(UInt32(1))
    }
    end.little(UInt32(0x06054b50)); end.little(UInt16(0)); end.little(UInt16(0))
    end.little(UInt16(clamping: count)); end.little(UInt16(clamping: count))
    end.little(UInt32(clamping: size)); end.little(UInt32(clamping: offset)); end.little(UInt16(0))
    try file.write(contentsOf: end)
  }
}
