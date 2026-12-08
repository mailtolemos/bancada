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
  @objc func selectAlertTeam(_ team: NSNumber, enabled: Bool, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    var selected = Set(FavouriteStore.alertTeams)
    if enabled { selected.insert(team.intValue) } else { selected.remove(team.intValue) }
    FavouriteStore.defaults?.set(Array(selected), forKey: "alertTeams")
    Task { @MainActor in FavouritePush.refresh() }
    resolve(Array(selected))
  }
  @objc func favourites(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(FavouriteStore.clubs)
  }

  @objc func setFavourite(_ team: NSNumber, enabled: Bool, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    guard let defaults = FavouriteStore.defaults else { reject("storage","Favourites unavailable",nil); return }
    var clubs = Set(FavouriteStore.clubs)
    if enabled { clubs.insert(team.intValue) } else { clubs.remove(team.intValue) }
    defaults.set(Array(clubs).sorted(), forKey: "clubs")
    WidgetCenter.shared.reloadTimelines(ofKind: "BancadaScores")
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

  @objc func reminderStatus(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(FavouriteStore.defaults?.bool(forKey: "reminders") ?? false)
  }

  @objc func refreshPush() { Task { @MainActor in FavouritePush.refresh() } }
}

@MainActor
enum FavouritePush {
  private static var pending = false
  private static var sending = false
  static func registered(_ data: Data) {
    let token = data.map { String(format: "%02x", $0) }.joined()
    UserDefaults.standard.set(token, forKey: "applePushToken")
    sync()
  }
  static func refresh() {
    if FavouriteStore.defaults?.bool(forKey: "reminders") == true {
      UIApplication.shared.registerForRemoteNotifications()
    }
    sync()
  }
  private static func sync() {
    pending = true
    guard !sending else { return }
    sending = true
    Task {
      defer { sending = false }
      while pending {
        pending = false
        guard let token = UserDefaults.standard.string(forKey: "applePushToken") else { return }
        let enabled = FavouriteStore.defaults?.bool(forKey: "reminders") == true
        let clubs = enabled ? FavouriteStore.alertTeams : []
        var req = URLRequest(url: URL(string: "https://www.bancada.live/api/push/ios")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token":token, "clubs":clubs])
        do {
          let (_, response) = try await URLSession.shared.data(for: req)
          guard (response as? HTTPURLResponse)?.statusCode == 204 else { continue }
        } catch { continue }
      }
    }
  }
}
