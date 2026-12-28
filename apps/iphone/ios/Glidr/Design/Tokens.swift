import SwiftUI

extension Color {
  static let paper = Color(hex: 0xFFFFFF)
  static let ink = Color(hex: 0x0E1F1D)
  static let mid = Color(hex: 0x5B6B68)
  static let faint = Color(hex: 0xA1AEAB)
  static let line = Color(hex: 0xE1EAE7)
  static let well = Color(hex: 0xEEF5F3)
  static let brand = Color(hex: 0x0B7469)
  static let brandSoft = Color(hex: 0xDCF1EC)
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
