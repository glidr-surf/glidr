import SwiftUI

enum GlidrLink: String, CaseIterable, Identifiable {
  case terms, privacy, community, data

  var id: Self { self }
  var title: String {
    switch self {
    case .terms: "Terms"
    case .privacy: "Privacy"
    case .community: "Community rules & help"
    case .data: "Data"
    }
  }
  var url: URL { URL(string: "https://glidr.surf/\(rawValue)")! }
}

struct CommunityLinks: View {
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      ForEach(GlidrLink.allCases) { link in
        Link(link.title, destination: link.url).accessibilityIdentifier("link-\(link.rawValue)")
      }
    }
    .buttonStyle(.link)
  }
}

struct PendingNotice: View {
  var body: some View {
    Text("Only you can see this until Glidr checks the listing.").font(.smallStrong).foregroundStyle(Color.ink)
  }
}

struct PostingNotice: View {
  let pending: Bool
  var photos = false

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      if pending { PendingNotice() }
      Text(pending ? "Once approved, your rating and opinion are public under your display name." : "Your rating and opinion are public under your display name.")
      if photos { Text("Photos are public too. Only add photos you own or have permission to share.") }
      Text("Review the gear. No harassment, hate, threats or other people's private details.")
      Link(GlidrLink.community.title, destination: GlidrLink.community.url).buttonStyle(.link)
    }
    .font(.small).foregroundStyle(Color.mid)
  }
}

struct SafetyMenu: View {
  let kind: Glidr.ReportKind
  let id, authorId, username: String
  @Environment(AppModel.self) private var app
  @State private var confirmingBlock = false

  var body: some View {
    Menu {
      Button(kind == .surfer ? "Report profile" : "Report opinion") { app.sheet = .report(kind, id: id, author: username) }
      Button("Block surfer", role: .destructive) { confirmingBlock = true }
      Link("Complaints and takedowns", destination: GlidrLink.community.url)
    } label: { Icon(.more, size: .m).frame(minWidth: 48, minHeight: 48).contentShape(.rect) }
    .accessibilityLabel("Report or block \(username)").accessibilityIdentifier("safety-\(kind.rawValue)-\(id)")
    .confirmationDialog("Block \(username)?", isPresented: $confirmingBlock, titleVisibility: .visible) {
      Button("Block surfer", role: .destructive) {
        Task {
          await app.asMember { surfer in
            guard surfer.id != authorId else { return }
            try await app.setBlocked(authorId, blocked: true)
            app.say("Surfer blocked.")
          }
        }
      }
    } message: { Text("Their opinions will be hidden from you while you’re signed in. You can unblock them in Settings.") }
  }
}

struct ReportScreen: View {
  let kind: Glidr.ReportKind
  let id, author: String
  @Environment(AppModel.self) private var app
  @State private var reason = ""
  @State private var signingIn = false
  @State private var sending = false
  @State private var problem: String?

  private var trimmed: String { reason.trimmingCharacters(in: .whitespacesAndNewlines) }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 12) {
        Text("Tell Glidr what to check on \(author)'s \(kind == .surfer ? "profile" : "opinion"). Your report isn't public.").font(.copy)
        TextField("Reason for reporting", text: $reason, axis: .vertical).font(.copy).lineLimit(3...8)
          .padding(16).modifier(Well()).accessibilityIdentifier("report-reason")
        Text("\(reason.unicodeScalars.count) / 500").font(.small).foregroundStyle(Color.mid)
        Link("Complaints and takedowns", destination: GlidrLink.community.url).buttonStyle(.link)
      }.padding(20)
    }
    .safeAreaInset(edge: .bottom) {
      Footer(problem: problem) {
        Button(sending ? "Sending" : "Send report") {
          if app.surfer == nil { signingIn = true } else {
            Task { do { try await send() } catch { problem = feedback(error) } }
          }
        }.buttonStyle(.main).disabled(sending || trimmed.isEmpty || reason.unicodeScalars.count > 500).accessibilityIdentifier("send-report")
      }
    }
    .navigationTitle(kind == .surfer ? "Report profile" : "Report opinion").navigationBarTitleDisplayMode(.inline)
    .toolbar { CloseButton() }
    .navigationDestination(isPresented: $signingIn) { SignInScreen(reason: .report) { _, _ in try await send() } }
  }

  private func send() async throws {
    sending = true
    defer { sending = false }
    try await Glidr.reportContent(kind, id: id, reason: trimmed)
    app.sheet = nil
    app.say("Report sent to Glidr for review.")
  }
}

struct BlockedScreen: View {
  private enum State { case loading, ready([Glidr.BlockedSurfer]), failed(String) }
  @Environment(AppModel.self) private var app
  @SwiftUI.State private var state = State.loading
  @SwiftUI.State private var busy: String?
  @SwiftUI.State private var problem: String?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 12) {
        switch state {
        case .loading: ProgressView()
        case .failed(let reason):
          Text(reason).font(.small)
          Button("Try again") { Task { await load() } }.buttonStyle(.link)
        case .ready(let surfers):
          if surfers.isEmpty { Text("You haven't blocked anyone.").font(.copy) }
          ForEach(surfers) { surfer in
            HStack {
              Text(surfer.username).font(.copyStrong)
              Spacer()
              Button("Unblock") {
                Task {
                  busy = surfer.id
                  problem = nil
                  defer { busy = nil }
                  do {
                    try await app.setBlocked(surfer.id, blocked: false)
                    state = .ready(surfers.filter { $0.id != surfer.id })
                  } catch { problem = feedback(error) }
                }
              }.buttonStyle(.small(.quiet)).disabled(busy != nil)
            }
          }
        }
        if let problem { Text(problem).font(.small).foregroundStyle(Color.surfRed) }
      }.frame(maxWidth: .infinity, alignment: .leading).padding(20)
    }
    .navigationTitle("Blocked surfers").navigationBarTitleDisplayMode(.inline)
    .task { await load() }
  }

  private func load() async {
    do { state = .ready(try await Glidr.getBlocked()) } catch { state = .failed(feedback(error, otherwise: "Couldn't load your blocked surfers.")) }
  }
}
