import SwiftUI
import WebKit

struct Watch: View {
  let videos: [Video]
  @State private var playing: String?

  var body: some View {
    Section("Watch a review") {
      VStack(alignment: .leading, spacing: 16) {
        Text("From YouTube. Not counted in the rating.").font(.small).foregroundStyle(Color.mid).padding(.top, -12)
        ForEach(videos) { video in
          if playing == video.id {
            YouTubePlayer(video: video)
              .aspectRatio(16 / 9, contentMode: .fit)
              .frame(minHeight: 200)
              .background(Color.ink)
              .clipShape(.rect(cornerRadius: 8))
              .accessibilityIdentifier("player-\(video.id)")
          } else {
            Button { playing = video.id } label: { film(video) }
              .buttonStyle(.plain)
              .accessibilityLabel("Play the \(video.critic) review, \(video.minutes) minutes")
              .accessibilityIdentifier("watch-\(video.id)")
          }
        }
      }
    }
  }

  private func film(_ video: Video) -> some View {
    HStack(spacing: 16) {
      AsyncImage(url: video.thumbnail) { $0.resizable().scaledToFill() } placeholder: { Color.well }
        .frame(width: 160, height: 90)
        .clipShape(.rect(cornerRadius: 8))
        .overlay(alignment: .bottomLeading) {
          Image(systemName: "play.fill").font(.system(size: 15)).foregroundStyle(Color.paper)
            .frame(width: 40, height: 40).background(Color.ink, in: .circle).padding(8)
        }
      VStack(alignment: .leading, spacing: 2) {
        Text(video.critic).font(.copyBold)
        Text(video.about).font(.small).foregroundStyle(Color.mid)
        Text("\(video.minutes) min").font(.small).foregroundStyle(Color.mid)
      }
      Spacer(minLength: 0)
    }
    .contentShape(.rect)
  }
}

private struct YouTubePlayer: UIViewRepresentable {
  @Environment(\.openURL) private var openURL
  let video: Video

  func makeCoordinator() -> Coordinator { Coordinator(openURL: openURL) }

  func makeUIView(context: Context) -> WKWebView {
    let settings = WKWebViewConfiguration()
    settings.allowsInlineMediaPlayback = true
    settings.mediaTypesRequiringUserActionForPlayback = []
    let view = WKWebView(frame: .zero, configuration: settings)
    view.uiDelegate = context.coordinator
    view.scrollView.isScrollEnabled = false
    view.isOpaque = false
    view.backgroundColor = .clear
    view.loadHTMLString("""
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <meta name="referrer" content="strict-origin-when-cross-origin">
      <style>body { margin: 0; background: #1A1714 } iframe { position: fixed; inset: 0; width: 100%; height: 100%; border: 0 }</style>
      <iframe src="https://www.youtube-nocookie.com/embed/\(video.youtube)?autoplay=1&playsinline=1&rel=0" title="YouTube" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>
      """, baseURL: URL(string: "https://glidr.surf"))
    return view
  }

  func updateUIView(_ view: WKWebView, context: Context) {}

  final class Coordinator: NSObject, WKUIDelegate {
    private let openURL: OpenURLAction

    init(openURL: OpenURLAction) { self.openURL = openURL }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
      if let url = action.request.url { openURL(url) }
      return nil
    }
  }
}
