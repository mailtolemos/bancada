import UserNotifications
import UIKit

final class GoalBadge: UNNotificationServiceExtension {
  private let lock = NSLock()
  private var handler: ((UNNotificationContent)->Void)?
  private var original: UNNotificationContent?
  private func finish(_ content: UNNotificationContent?) {
    lock.lock()
    let callback = handler
    handler = nil
    let result = content ?? original
    lock.unlock()
    if let result { callback?(result) }
  }
  override func didReceive(_ request: UNNotificationRequest, withContentHandler completion: @escaping (UNNotificationContent)->Void) {
    original = request.content
    handler = completion
    guard let raw = request.content.userInfo["clubCrest"] as? String,
          let url = URL(string:raw), url.scheme == "https",
          ["a.espncdn.com","imagecache.365scores.com","crests.football-data.org"].contains(url.host ?? ""),
          let content = request.content.mutableCopy() as? UNMutableNotificationContent else { finish(nil); return }
    URLSession.shared.dataTask(with:URLRequest(url:url,cachePolicy:.returnCacheDataElseLoad,timeoutInterval:4)) { data,response,_ in
      defer { self.finish(content) }
      guard (response as? HTTPURLResponse)?.statusCode == 200,let data,data.count<2000000,
            let png=UIImage(data:data)?.pngData() else { return }
      let file=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString+".png")
      do {
        try png.write(to:file)
        content.attachments=[try UNNotificationAttachment(identifier:"club",url:file)]
      } catch { return }
    }.resume()
  }
  override func serviceExtensionTimeWillExpire() { finish(nil) }
}
