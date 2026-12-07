import Foundation

enum FavouriteStore {
  static let suite = "group.app.bancada.mobile"
  static var defaults: UserDefaults? { UserDefaults(suiteName: suite) }
  static var clubs: [Int] { defaults?.array(forKey: "clubs") as? [Int] ?? [] }
}
