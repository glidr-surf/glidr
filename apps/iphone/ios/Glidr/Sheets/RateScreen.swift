import PhotosUI
import SwiftUI

struct RateScreen: View {
  private enum Step: Hashable { case photo, fins, signIn, done(isNew: Bool) }
  private enum Detail { case ride, waves, fins, job, size }
  private enum Status: Equatable {
    case loading, missing, open, posting, failed(String)
    var problem: String? { if case .failed(let reason) = self { reason } else { nil } }
  }

  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  let board: Board
  var stars = 0
  var opensFins = false
  @State private var draft = Draft()
  @State private var status = Status.loading
  @State private var isEdit = false
  @State private var detail: Detail?
  @State private var step: Step?
  @State private var picked: PhotosPickerItem?

  private var draftKey: String { "\(app.surfer?.id ?? "guest") \(board.id)" }

  var body: some View {
    Group {
      switch status {
      case .loading: ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      case .missing:
        ContentUnavailableView { Text("Couldn't load that board.").font(.copyStrong) } actions: { Button("Try again") { Task { await load() } }.buttonStyle(.small(.quiet)) }
      case .open, .posting, .failed: form
      }
    }
    .foregroundStyle(Color.ink)
    .background(Color.paper.ignoresSafeArea())
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .principal) {
        VStack(spacing: 0) {
          Text(board.name).font(.copyStrong)
          Text(board.shaper).font(.tiny).foregroundStyle(Color.mid)
        }
      }
      CloseButton()
    }
    .task { if status == .loading { await load() } }
    .onChange(of: draft) { app.drafts[draftKey] = draft }
    .onChange(of: picked) { if picked != nil { step = .photo } }
    .navigationDestination(item: $step) { step in
      switch step {
      case .photo: PhotoScreen(board: board, picked: $picked) { draft.photo = .new($0); self.step = nil }
      case .fins: PickFinScreen(title: "Favourites in it?") { draft.favouriteFin = $0; self.step = nil }
      case .signIn: SignInScreen(reason: .post) { surfer, isNew in try await postAsNewMember(isNew: isNew) }
      case .done(let isNew): DoneScreen(board: board, draft: draft, isNew: isNew)
      }
    }
  }

  private var form: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 32) {
        VStack(alignment: .leading, spacing: 4) {
          TapStars(rating: draft.rating, size: .xl, spacing: 20) { draft.rating = $0 }
          Text(Words.quips[draft.rating]).font(.copy).foregroundStyle(Color.mid)
        }
        PostingNotice(pending: board.pending == true, photos: board.pending != true)
        Ask("Is it yours?") {
          Text("Only you can see your ownership and wishlist.").font(.small).foregroundStyle(Color.mid)
          HStack(spacing: 8) {
            ForEach(Words.owned, id: \.0) { owned, label in
              Pick(label: label, isOn: (draft.owned ?? .now) == owned, fills: true) { draft.owned = owned }.accessibilityIdentifier("owned-\(owned)")
            }
          }
          more(.size, "Size & construction", [Dims(text: draft.size).description, draft.savedConstruction].filter { !$0.isEmpty }) {
            construction
            sizes
          }
        }
        Ask("Would you buy it again?") {
          HStack(spacing: 8) {
            Pick(label: "Take my money", isOn: draft.buyAgain == true, fills: true) { draft.buyAgain = draft.buyAgain == true ? nil : true }.accessibilityIdentifier("buy-yes")
            Pick(label: "Never again", isOn: draft.buyAgain == false, fills: true) { draft.buyAgain = draft.buyAgain == false ? nil : false }.accessibilityIdentifier("buy-no")
          }
        }
        Ask("Go on then") {
          TextField("Your opinion", text: $draft.text, prompt: Text("Blame the board. Blame the tide. Blame the bloke who snaked you.").foregroundStyle(Color.mid), axis: .vertical)
            .font(.copy).lineLimit(3...8).padding(.horizontal, 16).padding(.vertical, 12).modifier(Well()).accessibilityIdentifier("opinion-text")
            .onChange(of: draft.text) { if draft.text.count > 500 { draft.text = String(draft.text.prefix(500)) } }
          if board.pending != true { photo.padding(.top, 4) }
        }
        Ask("For the nerds") {
          VStack(spacing: 0) {
            more(.ride, "How it rides", Ride.all.compactMap { ride in draft.ride[ride.key].map { "\(ride.name) \(Int($0))" } }) {
              ForEach(Ride.all, id: \.key) { ride in
                VStack(alignment: .leading, spacing: 0) {
                  Text(ride.name).font(.copyStrong)
                  OneToTen(name: ride.name, value: $draft.ride[ride.key])
                  HStack { Text(ride.low); Spacer(); Text(ride.high) }.font(.small).foregroundStyle(Color.mid)
                }
              }
            }
            more(.waves, "Waves", chosen(Words.waves.map(\.0), draft.waveSizes) + chosen(Words.qualities, draft.waveQualities)) {
              picks("Size", Words.waves.map(\.0), $draft.waveSizes)
              picks("Quality", Words.qualities, $draft.waveQualities)
            }
            more(.fins, "Fins", [draft.favouriteFin.map { "\($0.maker) \($0.name)" }].compactMap(\.self) + chosen(Words.fins, draft.fins)) {
              picks("Setup", Words.fins, $draft.fins)
              favourite
            }
            more(.job, "Its job in your quiver", chosen(Words.roles, draft.roles)) {
              Picks(Words.roles, isOn: draft.roles.contains) { draft.roles.formSymmetricDifference([$0]) }
            }
          }
        }
      }
      .padding(20)
    }
    .scrollDismissesKeyboard(.interactively)
    .safeAreaInset(edge: .bottom) {
      Footer(problem: status.problem) {
        Button(status == .posting ? "Posting" : isEdit ? "Save changes" : "Post it") { if app.surfer == nil { step = .signIn } else { Task { await post() } } }
          .buttonStyle(.main).disabled(draft.rating == 0 || status == .posting).accessibilityIdentifier("post")
      }
    }
  }

  private var favourite: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("Your favourites in it").font(.small).foregroundStyle(Color.mid)
      if let fin = draft.favouriteFin, fin.id == nil || fin.pending == true { PendingNotice() }
      HStack(spacing: 16) {
        if let fin = draft.favouriteFin {
          Text("\(fin.maker) \(fin.name)").font(.copyStrong)
          Spacer(minLength: 0)
        }
        Button(draft.favouriteFin == nil ? "Pick your fins" : "Change") { step = .fins }.buttonStyle(.link).accessibilityIdentifier("pick-favourite-fin")
        if draft.favouriteFin != nil { Button("Remove") { draft.favouriteFin = nil }.buttonStyle(.link).foregroundStyle(Color.mid) }
      }
    }
  }

  @ViewBuilder private var photo: some View {
    switch draft.photo {
    case .none, .removed:
      PhotosPicker(selection: $picked, matching: .images) { AddPhoto() }
      .accessibilityIdentifier("add-photo")
    case .saved(let url): photoRow(BoardPicture(board, photo: url, height: 96))
    case .new(let cutout): photoRow(BoardPicture(board, local: UIImage(data: cutout.png), height: 96))
    }
  }

  private func photoRow(_ picture: BoardPicture) -> some View {
    HStack(spacing: 12) {
      picture
      Text("Your photo").font(.copy)
      Spacer()
      Button("Remove") { draft.photo = .removed; picked = nil }.buttonStyle(.link)
    }
  }

  private var construction: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text("Construction").font(.smallStrong).accessibilityHidden(true)
      if let options = board.constructions, !options.isEmpty {
        let selection = draft.savedConstruction
        Picks(options, isOn: { $0 == selection }, label: { $0 }) { draft.construction = $0 == selection ? "" : $0 }
      }
      TextField("Construction", text: $draft.construction, prompt: Text("PU, EPS, Lib Tech").foregroundStyle(Color.mid))
        .font(.copy).autocorrectionDisabled().textInputAutocapitalization(.never)
        .padding(.leading, 16).padding(.trailing, draft.construction.isEmpty ? 16 : 44).frame(height: 52).modifier(Well())
        .accessibilityIdentifier("construction")
        .overlay(alignment: .trailing) {
          if !draft.construction.isEmpty {
            Button { draft.construction = "" } label: { Icon(.close, size: .s).frame(width: 44, height: 44).contentShape(.rect) }
              .buttonStyle(.plain).foregroundStyle(Color.mid).accessibilityLabel("Clear construction").accessibilityIdentifier("clear-construction")
          }
        }
        .onChange(of: draft.construction) {
          if draft.construction.contains(where: \.isNewline) { draft.construction = draft.construction.split(whereSeparator: \.isNewline).joined(separator: " ") }
          if draft.construction.unicodeScalars.count > 60 { draft.construction = String(draft.construction.unicodeScalars.prefix(60)) }
        }
    }
  }

  @ViewBuilder private var sizes: some View {
    if let stock = board.stockSizes {
      let described = stock.map { Dims($0).description }
      Picks(described, isOn: { $0 == Dims(text: draft.size).description }, label: { $0.components(separatedBy: " × ")[0] }) {
        draft.size = $0.replacing("×", with: "x").replacing(" · ", with: ", ")
      }
    }
    Field(board.stockSizes == nil ? "Copy it off the stringer" : "Custom? Copy it off the stringer", text: $draft.size, prompt: "5'10 x 20 1/4 x 2 5/8, 33.8 L").accessibilityIdentifier("dims")
  }

  private func more(_ key: Detail, _ label: String, _ summary: [String], @ViewBuilder _ content: () -> some View) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Button { withAnimation(.snappy) { detail = detail == key ? nil : key } } label: {
        HStack {
          Text(label).layoutPriority(1)
          Spacer()
          Text(summary.isEmpty ? (detail == key ? "" : "Add") : summary.joined(separator: ", ")).foregroundStyle(Color.mid).lineLimit(1)
        }
        .font(.copy).frame(minHeight: 52).contentShape(.rect)
      }
      .buttonStyle(.plain).accessibilityIdentifier("more-\(label)")
      if detail == key { VStack(alignment: .leading, spacing: 16, content: content).padding(.top, 4).padding(.bottom, 20) }
    }
    .underlined()
  }

  private func picks(_ title: String, _ options: [String], _ chosen: Binding<Set<String>>) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(title).font(.small).foregroundStyle(Color.mid)
      Picks(options, isOn: chosen.wrappedValue.contains) { chosen.wrappedValue.formSymmetricDifference([$0]) }
    }
  }

  private func chosen(_ options: [String], _ picked: Set<String>) -> [String] { options.filter(picked.contains).map(\.asSentence) }

  private func load() async {
    status = .loading
    if app.member == .restoring || app.member == .unreachable { await app.enter() }
    guard app.member != .unreachable else { status = .missing; return }
    do {
      let mine = app.surfer == nil ? nil : try await Reads.$now.withValue(.within(60)) { [id = board.id] in try await Glidr.boardPage(id) }?.opinions.first(where: \.isMine)
      var saved = app.drafts[draftKey] ?? mine.map { Draft($0) } ?? Draft()
      if stars > 0 { saved.rating = stars }
      (draft, isEdit, status) = (saved, mine != nil, .open)
      if opensFins { (detail, step) = (.fins, .fins) }
    } catch { status = .missing }
  }

  private func post() async {
    guard let id = app.surfer?.id else { step = .signIn; return }
    status = .posting
    do {
      try await Backend.$account.withValue(id) { try await Glidr.post(draft, on: board, keepRest: false) }
      app.drafts[draftKey] = nil
      app.refresh()
      status = .open
      if isEdit { dismiss(); app.say("Changed your mind. Noted.") } else { step = .done(isNew: false) }
    } catch { status = .failed(feedback(error)) }
  }

  private func postAsNewMember(isNew: Bool) async throws {
    try await Glidr.post(draft, on: board, keepRest: true)
    app.drafts["guest \(board.id)"] = nil
    app.refresh()
    step = .done(isNew: isNew)
  }
}

private struct AddPhoto: View {
  nonisolated init() {}

  var body: some View {
    Label { Text("Add a photo") } icon: { Icon(.camera, size: .s) }
      .font(.smallStrong).padding(.horizontal, 16).frame(minHeight: 44).background(Color.well, in: .capsule)
  }
}

private struct PhotoScreen: View {
  private enum Status { case cutting, cut(Cutout, UIImage), refused(String) }

  let board: Board
  @Binding var picked: PhotosPickerItem?
  let use: (Cutout) -> Void
  @State private var status = Status.cutting
  @State private var original: UIImage?

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      ZStack {
        switch status {
        case .cut(let cutout, let image):
          cutout.ink.color
          BoardPicture(board, local: image, height: 300, lift: .poster).transition(.move(edge: .bottom).combined(with: .opacity))
        case .cutting, .refused:
          Color.well
          if let original { Image(uiImage: original).resizable().scaledToFit() }
          if case .cutting = status { ProgressView().controlSize(.large) }
        }
      }
      .frame(height: 350).clipShape(.rect(cornerRadius: .wellRadius))
      switch status {
      case .cutting: EmptyView()
      case .refused(let advice): Text(advice).font(.copy)
      case .cut: Text("Only the cutout is posted. By adding it, you confirm you own the photo or have permission to share it publicly on Glidr.").font(.small).foregroundStyle(Color.mid)
      }
      Spacer()
    }
    .foregroundStyle(Color.ink)
    .padding(20)
    .background(Color.paper.ignoresSafeArea())
    .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    .safeAreaInset(edge: .bottom) {
      Footer(problem: nil) {
        switch status {
        case .cutting: EmptyView()
        case .refused: another.buttonStyle(.main)
        case .cut(let cutout, _):
          HStack(spacing: 12) {
            Button("Flip it") { flip(cutout) }.buttonStyle(.quiet)
            another.buttonStyle(.quiet)
          }
          Button("Use this one") { use(cutout) }.buttonStyle(.main).accessibilityIdentifier("use-photo")
        }
      }
    }
    .task(id: picked) { await cut() }
  }

  private var title: String {
    switch status {
    case .cutting: "Cutting it out"
    case .cut: "Scrubs up well."
    case .refused: "Can't find the board in that"
    }
  }

  private var another: some View { PhotosPicker("Another photo", selection: $picked, matching: .images) }

  private func cut() async {
    status = .cutting
    do {
      guard let data = try await picked?.loadTransferable(type: Data.self) else { return }
      original = await UIImage(data: data)?.byPreparingThumbnail(ofSize: CGSize(width: 900, height: 900))
      let cutout = try await cutBoard(from: data)
      guard let image = UIImage(data: cutout.png), !Task.isCancelled else { return }
      withAnimation(.snappy) { status = .cut(cutout, image) }
    } catch CutoutError.endCutOff { status = .refused("The end's cut off. Step back and get the whole board in.") } catch where !Task.isCancelled {
      status = .refused("Whole board in shot, out of its bag, nobody stood in front of it.")
    } catch {}
  }

  private func flip(_ cutout: Cutout) {
    guard let image = UIImage(data: cutout.png) else { return }
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let flipped = UIGraphicsImageRenderer(size: image.size, format: format).image { context in
      context.cgContext.translateBy(x: image.size.width, y: image.size.height)
      context.cgContext.rotate(by: .pi)
      image.draw(at: .zero)
    }
    if let png = flipped.pngData() { withAnimation(.snappy) { status = .cut(Cutout(png: png, ink: cutout.ink), flipped) } }
  }
}
