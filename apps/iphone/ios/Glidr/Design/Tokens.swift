import SwiftUI

extension Color {
  static let paper = Color(hex: 0xFFFFFF, dark: 0x0C1716)
  static let ink = Color(hex: 0x0E1F1D, dark: 0xF1F8F6)
  static let mid = Color(hex: 0x5B6B68, dark: 0xB0C3BF)
  static let faint = Color(hex: 0xA1AEAB, dark: 0x839A95)
  static let line = Color(hex: 0xE1EAE7, dark: 0x314744)
  static let well = Color(hex: 0xEEF5F3, dark: 0x1A2B29)
  static let raised = Color(hex: 0xFFFFFF, dark: 0x243836)
  static let brand = Color(hex: 0x0B7469, dark: 0x5DDBBF)
  static let brandSoft = Color(hex: 0xDCF1EC, dark: 0x173F39)
  static let surfRed = Color(hex: 0xC8321D, dark: 0xFF826E)
  static let surfYellow = Color(hex: 0xFFCE1F)
  static let surfBlue = Color(hex: 0x2A5CA8, dark: 0x86B6FF)
  static let posterRed = Color(hex: 0xD93A22)
  static let posterBlue = Color(hex: 0x2A5CA8)
  static let deep = Color(hex: 0x0E1F1D)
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
