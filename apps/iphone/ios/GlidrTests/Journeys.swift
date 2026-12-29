import XCTest

@MainActor
final class Journeys: XCTestCase {
  private static let backend = "http://127.0.0.1:\(ProcessInfo.processInfo.environment["GLIDR_PORT"] ?? "54321")"
  private static let key = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImV4cCI6NDEwMjQ0NDgwMH0.f94_6WVcGNDRIGLY5SP1DbnPsThGrUe7VBQPvcKDM8A"
  private let hypto = "20000000-0000-0000-0000-000000000001"
  private let ghost = "20000000-0000-0000-0000-000000000008"
  private let hyptoOpinion = "30000000-0000-0000-0000-000000000001"
  private let performer = "50000000-0000-0000-0000-000000000001"
  private let app = XCUIApplication()

  override func setUp() async throws {
    continueAfterFailure = false
    app.launchArguments = ["-GlidrBackend", Self.backend, "-GlidrKey", Self.key, "-GlidrSignedOut", "YES"]
    app.launch()
  }

  func testGuestRatesFirstAndSignsInLast() {
    openHypto()
    tap("star-4")
    write("Goes in everything.", into: "opinion-text")
    XCTAssertFalse(find("post").exists)
    tap("finish-writing")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    see("Goes in everything.")
    tap("buy-yes")
    tap("post")
    signIn()
    let name = "Swift\(Int(Date.now.timeIntervalSince1970) % 100_000)"
    replace("my-name", with: name + "\n")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    write("191 cm\n", into: "my-height")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    XCTAssertEqual(find("share-size").value as? String, "0")
    tap("done")
    app.tabBars.buttons["Quiver"].tap()
    see(name)
    see("Goes in everything.")
    let quiver = find("quiver-now")
    let top = quiver.frame.minY
    tap("badge-Wordsmith")
    see("Write 100 words")
    XCTAssertEqual(quiver.frame.minY, top, accuracy: 1)
    tap("badge-Wannabe Corelord")
    see("1 of 10 so far.")
    XCTAssertEqual(quiver.frame.minY, top, accuracy: 1)
    let sold = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'owned-' AND identifier ENDSWITH '-before'")).firstMatch
    XCTAssertTrue(sold.waitForExistence(timeout: 10))
    sold.tapWhenVisible(in: app)
    see("No boards right now")
    tap("quiver-past")
    XCTAssertTrue(find("board-\(hypto)").waitForExistence(timeout: 10))
    see("Past 1")
    tap("settings")
    tap("share-size")
    tap("save-me")
    tap("settings")
    XCTAssertEqual(find("share-size").value as? String, "1")
    tap("share-size")
    tap("save-me")
    tap("settings")
    app.buttons["Sign out"].tapWhenVisible(in: app)
    XCTAssertTrue(find("sign-in").waitForExistence(timeout: 10))
    openHypto()
    app.buttons[name].firstMatch.tapWhenVisible(in: app)
    see("Public opinions")
    see("Goes in everything.")
    XCTAssertFalse(find("quiver-past").exists)
    XCTAssertFalse(app.staticTexts.matching(NSPredicate(format: "label CONTAINS '191 cm'")).firstMatch.exists)
  }

  func testGuestBookmarksABoardThenFindsItOnTheirWishlist() {
    openHypto()
    tap("bookmark")
    signIn()
    see("On your wishlist.")
    XCTAssertTrue(app.buttons["Take off your wishlist"].waitForExistence(timeout: 10))
    app.tabBars.buttons["Quiver"].tap()
    tap("quiver-wishlist")
    see("Wishlist 1")
    tap("board-\(hypto)")
    tap("bookmark")
    see("Off your wishlist.")
    XCTAssertTrue(app.buttons["Add to your wishlist"].waitForExistence(timeout: 10))
  }

  func testMemberChangesTheirMind() {
    signInFromQuiver()
    openHypto()
    tap("star-2")
    tap("more-Size & construction")
    write("Flax over EPS\n", into: "construction")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    write("5'10 x 20 1/4 x 2 5/8, 33.8 L\n", into: "dims")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    tap("buy-yes")
    tap("more-How it rides")
    tap("Speed-7")
    tap("post")
    tap("done")

    see("You gave it 2 stars")
    see("5'10\", 33.8L · Flax over EPS")
    find("my-opinion").tap()
    app.buttons["Edit"].firstMatch.tap()
    see("Meh.")
    app.buttons.matching(identifier: "star-5").allElementsBoundByIndex.last!.tap()
    tap("more-Size & construction")
    XCTAssertTrue(find("construction").waitForExistence(timeout: 5))
    XCTAssertEqual(find("construction").value as? String, "Flax over EPS")
    tap("clear-construction")
    tap("post")
    see("You gave it 5 stars")
    see("5'10\", 33.8L")
    XCTAssertFalse(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Flax over EPS'")).firstMatch.exists)

    find("my-opinion").tap()
    app.buttons["Delete"].firstMatch.tap()
    app.buttons["Delete it"].firstMatch.tap()
    see("Ridden it? Tap a star.")
  }

  func testVoteCountsAfterSigningIn() {
    openHypto()
    tap("up-\(hyptoOpinion)")
    signIn()
    waitUntilSelected("up-\(hyptoOpinion)", true)
    app.terminate()
    app.launchArguments.removeLast(2)
    app.launch()
    openHypto()
    waitUntilSelected("up-\(hyptoOpinion)", true)
    tap("up-\(hyptoOpinion)")
    waitUntilSelected("up-\(hyptoOpinion)", false)
  }

  func testAddsAMissingBoard() {
    signInFromQuiver()
    let name = "Hypto Local \(Int(Date.now.timeIntervalSince1970))"
    app.tabBars.buttons["Rate"].tap()
    let search = app.searchFields.allElementsBoundByIndex.last!
    XCTAssertTrue(search.waitForExistence(timeout: 10))
    search.tap()
    search.typeText(name)
    tap("add-board")
    write("Christenson\n", into: "new-shaper")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    tap("pick-GUN")
    waitUntilSelected("pick-GUN", true)
    see("Only you can see this until Glidr checks the listing.")
    tap("add-it")
    tap("star-5")
    see("Only you can see this until Glidr checks the listing.")
    XCTAssertFalse(find("add-photo").exists)
    tap("post")
    see("Noted.")
    tap("done")
    app.tabBars.buttons["Quiver"].tap()
    see(name)
    tap("settings")
    app.buttons["Sign out"].tapWhenVisible(in: app)
    XCTAssertTrue(find("sign-in").waitForExistence(timeout: 10))
    app.tabBars.buttons["Rate"].tap()
    let finder = app.searchFields.firstMatch
    finder.tap()
    finder.typeText("hypto")
    see("Add “hypto”")
    XCTAssertTrue(find("pick-\(hypto)").waitForExistence(timeout: 10))
    XCTAssertFalse(app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'pick-' AND label CONTAINS %@", name)).firstMatch.exists)
  }

  func testFindsTheBoardWhileAddingIt() {
    app.tabBars.buttons["Rate"].tap()
    XCTAssertTrue(find("pick-\(hypto)").waitForExistence(timeout: 10))
    for _ in 0..<8 where !find("add-board").exists { app.swipeUp() }
    tap("add-board")
    write("krypt", into: "new-model")
    tap("match-\(hypto)")
    see("Tap a star.")
  }

  func testPlaysAReview() {
    openHypto()
    let review = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Play the Noel Salas review'")).firstMatch
    XCTAssertTrue(review.waitForExistence(timeout: 10))
    review.tapWhenVisible(in: app)
    XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
    XCTAssertFalse(review.exists)
  }

  func testHomeChangesAndOpensABoard() {
    let highlight = find("highlight")
    XCTAssertTrue(highlight.waitForExistence(timeout: 15))
    let before = highlight.label
    for _ in 0..<5 where find("highlight").label == before {
      tap("shuffle")
      _ = XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: NSPredicate(format: "label != %@", before), object: find("highlight"))], timeout: 3)
    }
    XCTAssertNotEqual(find("highlight").label, before)
    see("Latest from the lineup")
    app.swipeDown(velocity: .fast)
    tap("highlight")
    XCTAssertTrue(app.buttons["compare"].waitForExistence(timeout: 10))
    app.navigationBars.buttons.firstMatch.tap()

    XCTAssertTrue(find("highlight").waitForExistence(timeout: 10))
    let next = find("highlight-1")
    let start = find("highlight").frame.minX
    find("highlight").swipeLeft()
    let settled = expectation(for: NSPredicate { _, _ in MainActor.assumeIsolated { abs(next.frame.minX - start) < 2 } }, evaluatedWith: nil)
    wait(for: [settled], timeout: 10)
    let card = next.label
    next.tap()
    let name = find("board-name")
    XCTAssertTrue(name.waitForExistence(timeout: 10))
    XCTAssertTrue(card.contains(name.label), "\(card) opened \(name.label)")
  }

  func testFiltersBySize() {
    tap("filter")
    drag("volume-from", by: 0.25)
    drag("length-to", by: -0.6)
    tap("pick-SHORT")
    let done = find("filter-done")
    wait(for: [expectation(for: NSPredicate(format: "label == 'Show 1 board'"), evaluatedWith: done)], timeout: 10)
    let sizes = find("span-volume").label
    XCTAssertTrue(sizes.hasSuffix("L and up"), sizes)
    done.tap()
    see(sizes)
    tap("order")
    app.buttons["Controversial"].firstMatch.tap()
    tap("any-size")
    XCTAssertTrue(find("any-size").waitForNonExistence(timeout: 10))
  }

  func testComparesByTyping() {
    let search = app.searchFields.firstMatch
    XCTAssertTrue(search.waitForExistence(timeout: 10))
    search.tap()
    search.typeText("ghost vs hypto")
    let row = app.buttons.containing(NSPredicate(format: "label BEGINSWITH[c] 'Compare Ghost'")).firstMatch
    XCTAssertTrue(row.waitForExistence(timeout: 10))
    row.tap()
    XCTAssertTrue(find("verdict").label.contains("GHOST is faster"))
  }

  func testPairsFinsWithABoardThenRatesThem() {
    openHypto()
    tap("say-fins")
    tap("add-fin")
    let name = "Keel \(Int(Date.now.timeIntervalSince1970))"
    write(name, into: "new-fin")
    write("True Ames", into: "new-fin-maker")
    tap("use-fin")
    see("True Ames \(name)")
    tap("pick-favourite-fin")
    tap("pick-fin-\(performer)")
    see("FCS Performer")
    app.swipeDown()
    tap("star-5")
    tap("post")
    signIn()
    tap("done")
    tap("fin-\(performer)")
    see("Boards they go in")
    app.swipeDown(velocity: .fast)
    tap("star-3")
    tap("post-fin")
    see("You gave them 3 stars")
    tap("edit-fin")
    see("They stay in.")
    write("Fine.", into: "fin-text")
    XCTAssertFalse(find("post-fin").exists)
    tap("finish-writing")
    XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
    see("Fine.")
    tap("post-fin")
    see("Fine.")
    tap("delete-fin-opinion")
    app.buttons["Delete it"].firstMatch.tap()
    see("Ridden them? Tap a star.")
  }

  func testReportsAnOpinionAndUnblocksItsAuthor() {
    signInFromQuiver()
    openHypto()
    let menu = "safety-board-\(hyptoOpinion)"
    tap(menu)
    app.buttons["Report opinion"].tap()
    XCTAssertFalse(find("send-report").isEnabled)
    write("Please review this opinion.", into: "report-reason")
    tap("send-report")
    see("Report sent to Glidr for review.")
    tap(menu)
    app.buttons["Block surfer"].tap()
    app.buttons["Block surfer"].tap()
    XCTAssertTrue(find(menu).waitForNonExistence(timeout: 10))
    see("Bought it on ankle-biters")
    XCTAssertFalse(find(menu).exists)
    app.tabBars.buttons["Quiver"].tap()
    tap("settings")
    tap("blocked-surfers")
    see("SaltyDawg")
    app.buttons["Unblock"].tapWhenVisible(in: app)
    see("You haven't blocked anyone.")
    app.navigationBars.buttons.firstMatch.tap()
    tap("sheet-close")
    app.tabBars.buttons["Browse"].tap()
    XCTAssertTrue(find(menu).waitForExistence(timeout: 10))
  }

  func testFollowsThenDeletesTheAccount() {
    signInFromQuiver()
    openHypto()
    app.buttons["SaltyDawg"].firstMatch.tapWhenVisible(in: app)
    tap("follow")
    XCTAssertTrue(app.buttons["Following"].waitForExistence(timeout: 10))
    app.tabBars.buttons["Quiver"].tap()
    tap("settings")
    tap("delete-account")
    app.buttons["Delete it all"].firstMatch.tap()
    XCTAssertTrue(find("sign-in").waitForExistence(timeout: 10))
  }

  private func openHypto() {
    app.tabBars.buttons["Browse"].tap()
    if !app.descendants(matching: .any).matching(identifier: "board-\(hypto)").firstMatch.exists { tap("type-Short") }
    tap("board-\(hypto)")
    XCTAssertTrue(app.buttons["compare"].waitForExistence(timeout: 10))
  }

  private func signInFromQuiver() {
    app.tabBars.buttons["Quiver"].tap()
    tap("sign-in")
    signIn()
    XCTAssertTrue(find("settings").waitForExistence(timeout: 10))
  }

  private func signIn() {
    write("ios-\(UUID().uuidString.prefix(8))@example.com", into: "email", confirm: false)
    tap("send-code")
    let code = find("code")
    XCTAssertTrue(code.waitForExistence(timeout: 10))
    app.typeText("123456")
  }

  private func waitUntilSelected(_ id: String, _ isSelected: Bool) {
    let state = expectation(for: NSPredicate(format: "exists == YES AND isSelected == %@", NSNumber(value: isSelected)), evaluatedWith: find(id))
    wait(for: [state], timeout: 15)
  }

  private func find(_ id: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: id).firstMatch }

  private func tap(_ id: String) {
    let element = find(id)
    XCTAssertTrue(element.waitForExistence(timeout: 15), "\(id) never appeared")
    element.tapWhenVisible(in: app)
  }

  private func drag(_ id: String, by share: CGFloat) {
    let thumb = find(id)
    XCTAssertTrue(thumb.waitForExistence(timeout: 15), "\(id) never appeared")
    let start = thumb.coordinate(withNormalizedOffset: .init(dx: 0.5, dy: 0.5))
    start.press(forDuration: 0.1, thenDragTo: start.withOffset(.init(dx: share * app.frame.width, dy: 0)))
  }

  private func write(_ text: String, into id: String, confirm: Bool = true) {
    let field = find(id)
    XCTAssertTrue(field.waitForExistence(timeout: 15), "\(id) never appeared")
    if confirm { field.tapWhenVisible(in: app) }
    (confirm ? field : app).typeText(text)
  }

  private func replace(_ id: String, with text: String) {
    let field = find(id)
    XCTAssertTrue(field.waitForExistence(timeout: 15), "\(id) never appeared")
    field.tap()
    let old = (field.value as? String) ?? ""
    field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: old.count) + text)
  }

  private func see(_ text: String) {
    let match = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", text, text)).firstMatch
    XCTAssertTrue(match.waitForExistence(timeout: 15), "Never saw “\(text)”")
  }
}

private extension XCUIElement {
  @MainActor
  func tapWhenVisible(in app: XCUIApplication) {
    for _ in 0..<8 where !isClear(in: app) { app.swipeUp(velocity: .slow) }
    tap()
  }

  @MainActor
  private func isClear(in app: XCUIApplication) -> Bool {
    guard exists, isHittable else { return false }
    return [app.tabBars.firstMatch, app.buttons["post"], app.buttons["save-me"]].allSatisfy { bar in
      !(bar.exists && bar.isHittable) || frame.maxY < bar.frame.minY || bar.frame.contains(frame)
    }
  }
}

extension Journeys {
  func testAppearancePersistsForGuestsAndMembers() {
    app.tabBars.buttons["Quiver"].tap()
    tap("guest-settings")
    tap("appearance-system")
    waitUntilSelected("appearance-system", true)
    XCTAssertFalse(find("save-me").exists)
    tap("appearance-dark")
    waitUntilSelected("appearance-dark", true)
    app.launch()
    app.tabBars.buttons["Quiver"].tap()
    tap("guest-settings")
    waitUntilSelected("appearance-dark", true)
    tap("appearance-light")
    waitUntilSelected("appearance-light", true)
    tap("sheet-close")
    tap("sign-in")
    signIn()
    tap("settings")
    XCTAssertTrue(find("save-me").waitForExistence(timeout: 10))
    waitUntilSelected("appearance-light", true)
    tap("appearance-system")
    waitUntilSelected("appearance-system", true)
    tap("sheet-close")
    tap("settings")
    waitUntilSelected("appearance-system", true)
  }
}
