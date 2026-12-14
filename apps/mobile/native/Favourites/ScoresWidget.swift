import SwiftUI
import WidgetKit
import AppIntents

private func tr(_ pt: String, _ en: String, _ fr: String) -> String {
  switch FavouriteStore.language {
  case "pt": return pt
  case "fr": return fr
  default: return en
  }
}

private struct Team: Decodable { let id: Int; let shortName: String; let tla: String }
private struct Game: Decodable, Identifiable {
  struct Score: Decodable { let home: Int?; let away: Int? }
  let id: Int
  let home: Team
  let away: Team
  let score: Score
  let status: String
  let utcDate: String
  let minute: Int?
  var live: Bool { ["IN_PLAY","PAUSED","LIVE"].contains(status) }
  var upcoming: Bool { ["TIMED","SCHEDULED"].contains(status) }
  var priority: Int { live ? 0 : upcoming ? 1 : 2 }
  var phase: String {
    if status == "PAUSED" { return tr("INT", "HT", "MT") }
    if live { return minute.map { String($0) + "′" } ?? tr("Direto", "Live", "Direct") }
    return tr("Fim", "FT", "Fin")
  }
}

private struct Feed: Decodable { let matches: [Game] }
private struct Fixture: Identifiable {
  let game: Game
  let kickOff: Date
  var id: Int { game.id }
}
private struct Entry: TimelineEntry {
  let date: Date
  let fixtures: [Fixture]
  let message: String
  let today: Bool
}

struct NextGames: AppIntent {
  static var title: LocalizedStringResource = "Bancada"
  static var openAppWhenRun = false
  @Parameter(title: "Page") var page: Int
  @Parameter(title: "Size") var size: Int
  init() {}
  init(page: Int, size: Int) { self.page = page; self.size = size }
  func perform() async throws -> some IntentResult {
    FavouriteStore.defaults?.set(page, forKey: "todayPage-\(size)")
    WidgetCenter.shared.reloadTimelines(ofKind: "BancadaToday")
    return .result()
  }
}

private struct Provider: TimelineProvider {
  let today: Bool
  func placeholder(in context: Context) -> Entry {
    Entry(date: .now, fixtures: [], message: today ? tr("Jogos de hoje","Today’s matches","Matchs du jour") : tr("Favoritos","Favourites","Favoris"), today: today)
  }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    Task { completion(await load()) }
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    Task {
      let entry = await load()
      let calendar = Calendar.current
      let midnight = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: entry.date))!
      let refresh = entry.date.addingTimeInterval(entry.fixtures.contains { $0.game.live } ? 300 : 900)
      let next = entry.fixtures.first { $0.game.upcoming && $0.kickOff > entry.date }?.kickOff ?? refresh
      var entries = [entry]
      if today && midnight <= refresh {
        entries.append(Entry(date: midnight, fixtures: [], message: tr("A atualizar…","Updating…","Actualisation…"), today: true))
      }
      completion(Timeline(entries: entries, policy: .after(min(refresh, next, midnight))))
    }
  }
  private func load() async -> Entry {
    let clubs = Set(FavouriteStore.clubs)
    let now = Date()
    func empty(_ message: String) -> Entry { Entry(date: now, fixtures: [], message: message, today: today) }
    if !today && clubs.isEmpty { return empty(tr("Escolhe clubes na app.","Choose clubs in the app.","Choisissez vos clubs dans l’app.")) }
    do {
      let (data, response) = try await URLSession.shared.data(from: URL(string:"https://www.bancada.live/api/matches?league=all")!)
      guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
      let feed = try JSONDecoder().decode(Feed.self, from: data)
      let parser = ISO8601DateFormatter()
      let fractional = ISO8601DateFormatter()
      fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
      func favourite(_ g: Game) -> Bool { clubs.contains(g.home.id) || clubs.contains(g.away.id) }
      let fixtures = feed.matches.compactMap { game -> Fixture? in
        guard game.live || game.upcoming || game.status == "FINISHED",
              let date = parser.date(from: game.utcDate) ?? fractional.date(from: game.utcDate),
              today ? Calendar.current.isDate(date, inSameDayAs: now) : favourite(game) else { return nil }
        return Fixture(game: game, kickOff: date)
      }.sorted { a, b in
        if a.game.priority != b.game.priority { return a.game.priority < b.game.priority }
        if favourite(a.game) != favourite(b.game) { return favourite(a.game) }
        if a.kickOff == b.kickOff { return a.id < b.id }
        return a.game.status == "FINISHED" ? a.kickOff > b.kickOff : a.kickOff < b.kickOff
      }
      let message = today ? tr("Sem jogos hoje.","No matches today.","Aucun match aujourd’hui.") :
        tr("Sem jogos próximos.","No matches in this period.","Aucun match sur cette période.")
      return Entry(date: now, fixtures: fixtures, message: message, today: today)
    } catch { return empty(tr("Resultados indisponíveis.","Scores unavailable.","Résultats indisponibles.")) }
  }
}

private struct ScoresView: View {
  @Environment(\.widgetFamily) private var family
  let entry: Entry
  private let lime = Color(red: 0.82, green: 0.99, blue: 0.41)
  var body: some View {
    let small = family == .systemSmall
    let size = family == .systemLarge ? 8 : small ? 2 : 3
    let pages = max(1, (entry.fixtures.count + size - 1) / size)
    let page = entry.today ? (FavouriteStore.defaults?.integer(forKey: "todayPage-\(size)") ?? 0) % pages : 0
    VStack(spacing: 4) {
      HStack {
        Text(entry.today ? tr("Hoje","Today","Aujourd’hui") : tr("Favoritos","Favourites","Favoris"))
          .font(.subheadline.bold()).foregroundStyle(lime).lineLimit(1).minimumScaleFactor(0.7)
        Spacer(minLength: 2)
        if entry.today && pages > 1 {
          Button(intent: NextGames(page: (page + 1) % pages, size: size)) {
            HStack(spacing: 3) {
              Text("\(page+1)/\(pages)").font(.caption2.bold())
              Image(systemName: "chevron.right.circle.fill")
            }.padding(.vertical, 3)
          }.buttonStyle(.plain).accessibilityLabel(tr("Página seguinte","Next page","Page suivante"))
        }
      }
      if entry.fixtures.isEmpty { Text(entry.message).font(.caption).frame(maxHeight:.infinity) }
      ForEach(entry.fixtures.dropFirst(page * size).prefix(size)) { row in
        let g = row.game
        HStack(spacing: 4) {
          Text(small ? g.home.tla : g.home.shortName).frame(maxWidth:.infinity,alignment:.trailing)
          VStack(spacing: 0) {
            if g.upcoming {
              Text(row.kickOff, style:.time).font(.caption.bold())
              if !entry.today { Text(row.kickOff, format:.dateTime.day().month(.abbreviated)).font(.caption2) }
            } else {
              Text("\(g.score.home.map(String.init) ?? "–")–\(g.score.away.map(String.init) ?? "–")").font(.subheadline.bold())
              Text(g.phase).font(.system(size: 10,weight:.bold)).foregroundStyle(g.live ? lime : Color.white.opacity(0.72))
            }
          }.frame(width: small ? 49 : 68)
          Text(small ? g.away.tla : g.away.shortName).frame(maxWidth:.infinity,alignment:.leading)
        }.font(.caption.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.65).frame(maxHeight:.infinity)
      }
      Spacer(minLength: 0)
      HStack {
        Text("bancada.").bold()
        Spacer()
        Text(entry.date, style:.time)
      }.font(.system(size:10)).foregroundStyle(.white.opacity(0.74))
    }.foregroundStyle(.white).monospacedDigit()
      .environment(\.locale, Locale(identifier: tr("pt_PT","en_GB","fr_FR")))
      .containerBackground(Color(red:0.095,green:0.11,blue:0.27),for:.widget)
  }
}

private struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BancadaToday", provider: Provider(today:true)) { ScoresView(entry:$0) }
      .configurationDisplayName(Text(tr("Jogos de hoje","Today’s matches","Matchs du jour")))
      .description(Text(tr("Jogos e resultados de hoje.","Today’s fixtures and scores.","Les matchs et résultats du jour.")))
      .supportedFamilies([.systemSmall,.systemMedium,.systemLarge])
  }
}

private struct FavouritesWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BancadaScores", provider: Provider(today:false)) { ScoresView(entry:$0) }
      .configurationDisplayName(Text(tr("Favoritos","Favourites","Favoris")))
      .description(Text(tr("Resultados dos teus clubes.","Your clubs’ scores.","Les résultats de vos clubs.")))
      .supportedFamilies([.systemSmall,.systemMedium,.systemLarge])
  }
}

@main struct BancadaWidgets: WidgetBundle {
  var body: some Widget {
    TodayWidget()
    FavouritesWidget()
  }
}
