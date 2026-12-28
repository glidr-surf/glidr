import Foundation

struct Ride {
  let key, name, low, high, better: String

  static let all = [
    Ride(key: "speed", name: "Speed", low: "Absolute bog", high: "Absolutely flying", better: "faster"),
    Ride(key: "manoeuvrability", name: "Turning", low: "Barge", high: "Whippy as", better: "looser"),
    Ride(key: "paddle_power", name: "Paddling", low: "Arm burner", high: "Wave magnet", better: "easier to paddle"),
  ]
}

enum Words {
  static let quips = ["Tap a star.", "Binned it.", "Meh.", "Does the job.", "Proper good. Would tell your mates.", "The magic board."]
  static let finQuips = ["Tap a star.", "Ballast.", "Slid out. Blamed the fins.", "They stay in.", "Proper drive.", "Never taking them out."]
  static let waves = [("ANKLE BITERS", "Ankle"), ("WAIST-CHEST", "Waist"), ("HEAD HIGH", "Head"), ("OVERHEAD", "Over"), ("DOUBLE OVERHEAD", "Double"), ("THE EDDIE", "Eddie")]
  static let qualities = ["TUESDAY SLOP", "AVERAGE DAY", "FUN ONES", "PROPER WAVES", "GREEN ROOMS"]
  static let fins = ["SINGLE", "TWIN", "TRI", "QUAD", "2+1", "FINLESS"]
  static let owned = [(Owned.now, "Have it"), (.before, "Sold it"), (.never, "Tried it")]
  static let roles = ["DAILY DRIVER", "GROVELLER", "WHEN IT'S PUMPING", "TRAVEL STICK", "FROTH MACHINE", "GARAGE ART"]
}

extension String {
  var asSentence: String { (prefix(1) + dropFirst().lowercased()).replacing("eddie", with: "Eddie") }
}

func quoted(_ text: String) -> String {
  if let whole = text.firstMatch(of: /^.{1,130}[.!?](?=\s|$)/.dotMatchesNewlines()) { return "“\(whole.output)”" }
  return text.count <= 130 ? "“\(text)”" : "“\(text.prefix(130).replacing(/\s+\S*$/, with: ""))…”"
}

extension Int {
  var grouped: String { formatted(.number.locale(Locale(identifier: "en_GB"))) }
}

func plural(_ count: Int, _ thing: String) -> String { "\(count.grouped) \(thing)\(count == 1 ? "" : "s")" }

func describeSize(height: String?, weight: String?) -> String {
  let isBare = { (text: String) in text.allSatisfy(\.isNumber) }
  let isMetric = "\(height ?? "")\(weight ?? "")".localizedCaseInsensitiveContains("cm") || (weight ?? "").localizedCaseInsensitiveContains("kg") || (Double(height ?? "") ?? 0) > 100
  return [
    height.map { isBare($0) && !$0.isEmpty ? "\($0) cm" : $0 },
    weight.map { isBare($0) && !$0.isEmpty ? "\($0) \(isMetric ? "kg" : "lbs")" : $0 },
  ].compactMap(\.self).filter { !$0.isEmpty }.joined(separator: ", ")
}

extension Comparison {
  var verdict: String {
    guard isCallable else { return "Too few opinions to call it." }
    let said = sides.compactMap { side -> String? in
      let better = Ride.all.filter { side.wins.contains($0.key) }.map(\.better)
      return better.isEmpty ? nil : "\(side.board.name) is \(better.formatted(.list(type: .and).locale(Locale(identifier: "en_GB"))))."
    }
    return said.isEmpty ? "Surfers can't split them." : said.joined(separator: " ")
  }
}
