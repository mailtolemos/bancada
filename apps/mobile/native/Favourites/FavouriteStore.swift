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
