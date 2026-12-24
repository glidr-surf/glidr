import ExpoModulesCore

public class BoardCutoutModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BoardCutout")

    Constants { () -> [String: Any] in
      if #available(iOS 17.0, *) { return ["isSupported": true] }
      return ["isSupported": false]
    }

    AsyncFunction("cut") { (uri: URL) -> [String: Any] in
      guard #available(iOS 17.0, *) else { return refusal(.none) }
      let output = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).png")
      switch try cutBoard(from: uri, to: output) {
      case .refused(let why): return refusal(why)
      case .cut(let ink): return ["ok": true, "uri": output.absoluteString, "ink": ink]
      }
    }
  }
}

private func refusal(_ why: Refusal) -> [String: Any] {
  ["ok": false, "why": why.rawValue]
}
