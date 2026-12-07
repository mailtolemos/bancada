import SwiftUI
import WidgetKit

private struct Team: Decodable { let id: Int; let shortName: String }
private struct Game: Decodable, Identifiable {
  struct Score: Decodable { let home: Int?; let away: Int? }
  let id: Int; let home: Team; let away: Team; let score: Score
  let status: String; let utcDate: String; let minute: Int?
  var live: Bool { ["IN_PLAY","PAUSED","LIVE"].contains(status) }
  var phase: String {
    if status == "PAUSED" { return "Intervalo" }
    if live { return minute.map { "Ao vivo · " + String($0) + "′" } ?? "Ao vivo" }
    return "Final"
  }
  var upcoming: Bool { ["TIMED","SCHEDULED"].contains(status) }
}
private struct Feed: Decodable { let matches: [Game] }
private struct Entry: TimelineEntry { let date: Date; let games: [Game]; let message: String }
private struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: .now, games: [], message: "Jogos dos favoritos") }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(placeholder(in: context)) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    Task {
      var games: [Game] = []
      let clubs = Set(FavouriteStore.clubs)
      var message = clubs.isEmpty ? "Escolhe os teus clubes na app." : "Sem jogos na janela atual."
      if !clubs.isEmpty {
        do {
          let (data,response) = try await URLSession.shared.data(from: URL(string:"https://www.bancada.live/api/matches?league=all")!)
          guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
          let sorted = try JSONDecoder().decode(Feed.self,from:data).matches.filter { clubs.contains($0.home.id) || clubs.contains($0.away.id) }
          games = sorted.filter(\.live) + sorted.filter(\.upcoming).sorted { $0.utcDate < $1.utcDate } + sorted.filter { $0.status == "FINISHED" }.sorted { $0.utcDate > $1.utcDate }
        } catch { message = "Resultados indisponíveis." }
      }
      let entry = Entry(date:.now,games:games,message:message)
      completion(Timeline(entries:[entry], policy:.after(Date().addingTimeInterval(games.contains(where: \.live) ? 300 : 900))))
    }
  }
}
private struct ScoresView: View {
  let entry: Entry
  var body: some View {
    VStack(alignment:.leading,spacing:6) {
      Text("bancada.").bold().foregroundStyle(.green)
      if entry.games.isEmpty { Text(entry.message).font(.caption) }
      ForEach(entry.games.prefix(2)) { g in
        VStack(alignment:.leading,spacing:1) {
          Text("\(g.home.shortName) · \(g.away.shortName)").lineLimit(1).minimumScaleFactor(0.7)
          if g.upcoming {
            Text(String(g.utcDate.prefix(16)).replacingOccurrences(of:"T",with:" ")+" UTC").font(.caption2)
          } else {
            Text("\(g.score.home.map(String.init) ?? "–") : \(g.score.away.map(String.init) ?? "–")  \(g.phase)").font(.caption.bold())
          }
        }
      }
      Text(entry.date,style:.time).font(.caption2).foregroundStyle(.secondary)
    }.frame(maxWidth:.infinity,alignment:.leading).containerBackground(.background,for:.widget)
  }
}
@main struct BancadaScores: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind:"BancadaScores",provider:Provider()) { ScoresView(entry:$0) }
      .configurationDisplayName("Favoritos").description("Resultados dos teus clubes favoritos.").supportedFamilies([.systemSmall,.systemMedium])
  }
}
