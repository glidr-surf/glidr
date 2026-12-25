import Foundation

struct Span: Equatable, Sendable {
  var from, to: Double?

  var query: String { "[\(from.map(Dims.number) ?? ""),\(to.map(Dims.number) ?? "")]" }
}

typealias Sizes = [Measure: Span]

enum Measure: String, CaseIterable, Sendable {
  case length, volume, width, thickness

  var name: String { rawValue.capitalized }

  var bounds: ClosedRange<Double> {
    switch self {
    case .length: 60...120
    case .volume: 20...80
    case .width: 17...24
    case .thickness: 2...3.5
    }
  }

  var middle: Double { (bounds.lowerBound + bounds.upperBound) / 2 }

  var step: Double {
    switch self {
    case .length, .volume: 1
    case .width: 0.25
    case .thickness: 0.125
    }
  }

  private var unit: String {
    switch self {
    case .length: ""
    case .volume: " L"
    case .width, .thickness: "\""
    }
  }

  private func bare(_ value: Double) -> String {
    switch self {
    case .length: Dims.feet(value)
    case .volume: Dims.number(value)
    case .width, .thickness: Dims.fraction(value)
    }
  }

  func say(_ value: Double) -> String { bare(value) + unit }

  func describe(_ span: Span) -> String {
    switch (span.from, span.to) {
    case (let from?, let to?): from == to ? say(from) : "\(bare(from)) to \(say(to))"
    case (let from?, nil): "\(say(from)) and up"
    case (nil, let to?): "Up to \(say(to))"
    case (nil, nil): "Any"
    }
  }

  static func describe(_ sizes: Sizes) -> String {
    allCases.compactMap { measure in sizes[measure].map(measure.describe) }.joined(separator: " · ")
  }
}
