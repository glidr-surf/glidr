import SwiftUI

extension Color {
  static let paper = Color(hex: 0xFFFFFF)
  static let ink = Color(hex: 0x121110)
  static let mid = Color(hex: 0x6B6760)
  static let faint = Color(hex: 0xAAA69F)
  static let line = Color(hex: 0xE8E6E1)
  static let well = Color(hex: 0xF4F3F0)
  static let surfRed = Color(hex: 0xD93A22)
  static let surfYellow = Color(hex: 0xFFCE1F)
  static let surfBlue = Color(hex: 0x2A5CA8)
  static let blank = Color(hex: 0xFFFFFF)
}

enum TextSize: CGFloat { case tiny = 13, small = 15, body = 17, title = 22, page = 28 }
enum DisplaySize: CGFloat { case s = 40, m = 48, l = 64, xl = 88 }
enum IconSize: CGFloat { case xs = 14, s = 18, m = 22, l = 32, xl = 44 }

extension CGFloat {
  static let wellRadius: CGFloat = 12
  static let cardRadius: CGFloat = 20
  static let posterRadius: CGFloat = 28
  static let ruleLine: CGFloat = 1
  static let inkLine: CGFloat = 1.5
  static let onLine: CGFloat = 2
}
