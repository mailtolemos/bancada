import Foundation
import UIKit
import React
import WidgetKit
import UserNotifications

@objc(BancadaFavourites)
class BancadaFavourites: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool { false }
  @objc func alertTeams(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(FavouriteStore.alertTeams)
  }
  @objc func selectAlertTeam(_ team: NSNumber, enabled: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    Task { @MainActor in
      do {
        let ids = try await FavouritePush.select(team.intValue, enabled: enabled)
        resolve(ids)
      } catch { reject("registration", error.localizedDescription, error) }
    }
  }

  @objc func testPush(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    Task { @MainActor in
      do {
        try await FavouritePush.test()
        resolve(true)
      } catch { reject("test", error.localizedDescription, error) }
    }
  }

  @objc func favourites(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(FavouriteStore.clubs)
  }

  @objc func setFavourite(_ team: NSNumber, enabled: Bool, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    guard let defaults = FavouriteStore.defaults else { reject("storage","Favourites unavailable",nil); return }
    var clubs = Set(FavouriteStore.clubs)
    if enabled { clubs.insert(team.intValue) } else { clubs.remove(team.intValue) }
    defaults.set(Array(clubs).sorted(), forKey: "clubs")
    WidgetCenter.shared.reloadAllTimelines()
    resolve(Array(clubs))
  }

  @objc func reminders(_ enabled: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    let center = UNUserNotificationCenter.current()
    if !enabled {
      FavouriteStore.defaults?.set(false, forKey: "reminders")
      center.removeAllPendingNotificationRequests()
      resolve(false)
      return
    }
    if FavouriteStore.defaults?.object(forKey:"alertTeams") == nil { FavouriteStore.defaults?.set(FavouriteStore.alertTeams, forKey:"alertTeams") }
    center.requestAuthorization(options: [.alert,.sound]) { granted, error in
      if let error { reject("permission",error.localizedDescription,error); return }
      FavouriteStore.defaults?.set(granted, forKey: "reminders")
      resolve(granted)
    }
  }

  @objc func reminderStatus(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    Task { @MainActor in
      let settings = await UNUserNotificationCenter.current().notificationSettings()
      resolve(settings.authorizationStatus == .authorized && FavouritePush.confirmed)
    }
  }

  @objc func setLanguage(_ code: String) {
    guard ["pt", "en", "fr"].contains(code) else { return }
    FavouriteStore.defaults?.set(code, forKey: "language")
    WidgetCenter.shared.reloadAllTimelines()
    Task { @MainActor in FavouritePush.refresh() }
  }

  @objc func refreshPush() { Task { @MainActor in FavouritePush.refresh() } }
}

final class MatchNotificationDelegate: NSObject, UNUserNotificationCenterDelegate {
  static let shared = MatchNotificationDelegate()
  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                              withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void) {
    completion([.banner, .list, .sound])
  }
}

@MainActor
enum FavouritePush {
  static var confirmed = false
  private static var currentToken: String?
  private static var busy = false
  private static var pending = false

  static func registered(_ data: Data) {
    let token = data.map { String(format: "%02x", $0) }.joined()
    if currentToken != token {
      currentToken = token
      confirmed = false
      refresh()
    }
  }

  private static func deviceToken() async throws -> String {
    if let currentToken { return currentToken }
    UIApplication.shared.registerForRemoteNotifications()
    for _ in 0..<60 {
      try await Task.sleep(nanoseconds: 200_000_000)
      if let currentToken { return currentToken }
    }
    throw URLError(.timedOut)
  }

  private static func post(_ clubs: [Int], test: Bool = false) async throws {
    let token = try await deviceToken()
    let path = test ? "/test" : ""
    var request = URLRequest(url: URL(string: "https://www.bancada.live/api/push/ios" + path)!)
    request.timeoutInterval = 12
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try JSONSerialization.data(withJSONObject: ["token": token, "clubs": clubs, "language": FavouriteStore.language])
    let (_, response) = try await URLSession.shared.data(for: request)
    guard (response as? HTTPURLResponse)?.statusCode == 204 else { throw URLError(.badServerResponse) }
  }

  static func select(_ id: Int, enabled: Bool) async throws -> [Int] {
    while busy { try await Task.sleep(nanoseconds: 100_000_000) }
    busy = true
    defer { finish() }
    var selected = Set(FavouriteStore.alertTeams)
    if enabled { selected.insert(id) } else { selected.remove(id) }
    let ids = selected.sorted()
    try await post(ids)
    FavouriteStore.defaults?.set(ids, forKey: "alertTeams")
    FavouriteStore.defaults?.set(!ids.isEmpty, forKey: "reminders")
    confirmed = true
    return ids
  }

  static func test() async throws {
    guard !FavouriteStore.alertTeams.isEmpty else { throw URLError(.badURL) }
    try await post(FavouriteStore.alertTeams)
    confirmed = true
    try await post([], test: true)
  }

  private static func finish() {
    busy = false
    if pending { pending = false; refresh() }
  }

  static func refresh() {
    guard FavouriteStore.defaults?.bool(forKey: "reminders") == true else { return }
    if busy { pending = true; return }
    busy = true
    Task {
      defer { finish() }
      let settings = await UNUserNotificationCenter.current().notificationSettings()
      guard settings.authorizationStatus == .authorized else { confirmed = false; return }
      for attempt in 1...3 {
        do {
          try await post(FavouriteStore.alertTeams)
          confirmed = true
          return
        } catch {
          confirmed = false
          if attempt < 3 { try? await Task.sleep(nanoseconds: UInt64(attempt) * 1_000_000_000) }
        }
      }
    }
  }
}

import WebKit

@objc(BancadaPressManager)
final class BancadaPressManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool { true }
  override func view() -> UIView! { PressReader() }
}

final class PressReader: UIView, WKNavigationDelegate {
  private let browser = WKWebView()
  @objc var onLoadState: RCTDirectEventBlock?
  @objc var publication: String = "" {
    didSet {
      guard publication.range(of: "^[a-z0-9-]+$", options: .regularExpression) != nil,
            let url = URL(string: "https://www.frontpages.com/" + publication + "/") else { return }
      browser.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25))
    }
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    browser.navigationDelegate = self
    browser.allowsBackForwardNavigationGestures = true
    browser.scrollView.contentInsetAdjustmentBehavior = .never
    addSubview(browser)
  }
  required init?(coder: NSCoder) { return nil }
  override func layoutSubviews() {
    super.layoutSubviews()
    browser.frame = bounds
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    onLoadState?(["state": "ready"])
  }
  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    if (error as NSError).code != NSURLErrorCancelled { onLoadState?(["state": "failed"]) }
  }
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    self.webView(webView, didFail: navigation, withError: error)
  }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    onLoadState?(["state": "failed"])
  }
  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
               decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let url = action.request.url else { decisionHandler(.cancel); return }
    if action.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
    if url.scheme == "https", url.host == "www.frontpages.com", action.targetFrame != nil {
      decisionHandler(.allow)
    } else {
      decisionHandler(.cancel)
      if action.navigationType == .linkActivated && url.scheme == "https" { UIApplication.shared.open(url) }
    }
  }
  func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
               decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
    if response.isForMainFrame, let http = response.response as? HTTPURLResponse, http.statusCode >= 400 {
      onLoadState?(["state": "failed"])
      decisionHandler(.cancel)
    } else { decisionHandler(.allow) }
  }
}
