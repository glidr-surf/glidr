import SwiftUI

extension Color {
  static let paper = Color(hex: 0xF2E6CE)
  static let ink = Color(hex: 0x1A1714)
  static let mid = Color(hex: 0x6A5A40)
  static let line = Color(hex: 0xD8C8A8)
  static let well = Color(hex: 0xEADCBF)
  static let surfRed = Color(hex: 0xE8432A)
  static let surfYellow = Color(hex: 0xFFD000)
  static let surfBlue = Color(hex: 0x2A5CA8)
  static let blank = Color(hex: 0xFBF6EA)
}

enum TextSize: CGFloat { case tiny = 13, small = 14, body = 17, large = 19, title = 22 }
enum DisplaySize: CGFloat { case s = 21, m = 26, l = 40, xl = 58, xxl = 104 }
enum IconSize: CGFloat { case xs = 14, s = 18, m = 22, l = 32, xl = 44 }

extension CGFloat {
  static let wellRadius: CGFloat = 12
  static let ruleLine: CGFloat = 1
  static let inkLine: CGFloat = 1.5
  static let onLine: CGFloat = 2
}
