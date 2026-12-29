import Foundation

struct Draft: Equatable, Sendable {
  enum Photo: Equatable, Sendable {
    case none, removed
    case saved(URL)
    case new(Cutout)
  }

  var rating = 0
  var owned: Owned?
  var buyAgain: Bool?
  var text = ""
  var photo = Photo.none
  var ride: [String: Double] = [:]
  var waveSizes: Set<String> = []
  var waveQualities: Set<String> = []
  var fins: Set<String> = []
  var favouriteFin: FinChoice?
  var roles: Set<String> = []
  var size = ""
  var construction = ""

  var savedConstruction: String { construction.trimmingCharacters(in: .whitespacesAndNewlines) }

  var savedText: String? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
  }

  var scores: [String: Double] {
    var scores = ride
    scores["overall_rating"] = Double(rating)
    scores["buy_again"] = buyAgain.map { $0 ? 1 : 0 }
    return scores
  }

  var tags: [String: [String]] {
    let dims = Dims(text: size)
    let material = savedConstruction
    return [
      "wave_size": waveSizes.sorted(),
      "wave_quality": waveQualities.sorted(),
      "fin_setup": fins.sorted(),
      "fin": [],
      "quiver_role": roles.sorted(),
      "construction": material.isEmpty ? [] : [material],
      "board_length": dims.length.map { ["\(Dims.feet($0))\""] } ?? [],
      "board_width": dims.width.map { ["\(Dims.inches($0))\""] } ?? [],
      "board_thickness": dims.thickness.map { ["\(Dims.inches($0))\""] } ?? [],
      "board_volume": dims.volume.map { ["\(Dims.number($0))L"] } ?? [],
    ]
  }
}

extension Draft {
  init(_ opinion: Opinion) {
    let tags = opinion.tags
    rating = opinion.rating
    owned = opinion.owned
    buyAgain = opinion.scores["buy_again"].map { $0 == 1 }
    text = opinion.text ?? ""
    photo = opinion.photo.map { .saved($0.url) } ?? .none
    ride = opinion.scores.filter { !["overall_rating", "buy_again"].contains($0.key) }
    waveSizes = Set(tags["wave_size"] ?? [])
    waveQualities = Set(tags["wave_quality"] ?? [])
    fins = Set(tags["fin_setup"] ?? [])
    favouriteFin = opinion.fin
    roles = Set(tags["quiver_role"] ?? [])
    construction = opinion.construction ?? ""
    let outline = ["board_length", "board_width", "board_thickness"].compactMap { tags[$0]?.first }.joined(separator: " x ")
    size = [outline, tags["board_volume"]?.first ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")
  }
}
