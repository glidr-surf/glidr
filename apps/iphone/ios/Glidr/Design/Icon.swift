import SwiftUI

struct Icon: View {
  let image: ImageResource
  let size: IconSize

  init(_ image: ImageResource, size: IconSize = .m) { (self.image, self.size) = (image, size) }

  var body: some View { Image(image).resizable().frame(width: size.rawValue, height: size.rawValue) }
}

struct ShareButton: View {
  let page: Page
  var title = "Share"

  var body: some View { ShareLink(item: page.link) { Label(title, image: .share) } }
}
