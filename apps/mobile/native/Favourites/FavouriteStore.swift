import Foundation

enum FavouriteStore {
  static let suite = "group.app.bancada.mobile"
  static var defaults: UserDefaults? { UserDefaults(suiteName: suite) }
  static var language: String {
    let code = defaults?.string(forKey: "language") ?? Locale.preferredLanguages.first.map { String($0.prefix(2)) } ?? "en"
    return ["pt", "en", "fr"].contains(code) ? code : "en"
  }
  static var alertTeams: [Int] {
    if let stored = defaults?.array(forKey: "alertTeams") as? [Int] { return stored }
    return defaults?.bool(forKey: "reminders") == true ? clubs : []
  }
  static var clubs: [Int] { defaults?.array(forKey: "clubs") as? [Int] ?? [] }
}

import WidgetKit

// WidgetKit tokens are independent of alert permissions and APNs device tokens.
enum ScoreSubscription {
  static func refresh() {
    if #available(iOS 26.0, *) {
      Task { await synchronize() }
    }
  }

  @available(iOS 26.0, *)
  static func synchronize() async {
    guard let info = await WidgetCenter.shared.currentPushInfo,
          let widgets = try? await WidgetCenter.shared.currentConfigurations() else { return }
    await register(info.token, kinds: Set(widgets.map(\.kind)))
  }

  static func register(_ data: Data, kinds: Set<String>) async {
    let token = data.map { String(format:"%02x",$0) }.joined()
    let today = kinds.contains("BancadaToday")
    let clubs = kinds.contains("BancadaScores") ? FavouriteStore.clubs.sorted() : []
    let payload: [String:Any] = ["token":token, "today":today, "clubs":clubs]
    guard let body = try? JSONSerialization.data(withJSONObject:payload, options:.sortedKeys),
          let defaults = FavouriteStore.defaults else { return }
    let key = "widgetSubscriptionV1"
    if defaults.data(forKey:key) == body,
       Date().timeIntervalSince1970 - defaults.double(forKey:key+"Time") < 86400 { return }
    var request = URLRequest(url:URL(string:"https://www.bancada.live/api/push/widgets")!)
    request.httpMethod = "POST"
    request.setValue("application/json",forHTTPHeaderField:"Content-Type")
    request.httpBody = body
    request.timeoutInterval = 5
    guard let (_,response) = try? await URLSession.shared.data(for:request),
          (response as? HTTPURLResponse)?.statusCode == 204 else { return }
    defaults.set(body,forKey:key)
    defaults.set(Date().timeIntervalSince1970,forKey:key+"Time")
  }
}
