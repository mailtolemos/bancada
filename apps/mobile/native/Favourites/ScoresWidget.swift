import ImageIO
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

private struct Team: Decodable { let id: Int; let shortName: String; let tla: String; let crest: String? }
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
  var page=0
  var badges:[Int:UIImage]=[:]
}

struct NextGames: AppIntent {
  static var title: LocalizedStringResource = "Bancada"
  static var openAppWhenRun = false
  @Parameter(title: "Page") var page: Int
  @Parameter(title: "Size") var size: Int
  @Parameter(title: "Today", default:true) var today:Bool
  init() {}
  init(page: Int, size: Int, today:Bool) { self.today=today; self.page = page; self.size = size }
  func perform() async throws -> some IntentResult {
    FavouriteStore.defaults?.set(page, forKey: today ? "todayPage-\(size)" : "clubsPage-\(size)")
    WidgetCenter.shared.reloadTimelines(ofKind: today ? "BancadaToday" : "BancadaScores")
    return .result()
  }
}

private func capacity(_ family: WidgetFamily) -> Int {
  family == .systemSmall || family == .accessoryRectangular ? 1 : family == .systemLarge ? 8 : 3
}

// WidgetKit renders snapshots offline. Resolve just this page's crests before handing it the entry.
private func loadBadges(_ fixtures: ArraySlice<Fixture>) async -> [Int:UIImage] {
  await withTaskGroup(of:(Int,UIImage?).self) { group in
    var ids=Set<Int>()
    for team in fixtures.flatMap({[$0.game.home,$0.game.away]}) {
      guard ids.insert(team.id).inserted, let crest=team.crest,
            let url=URL(string:crest),url.scheme=="https" else {continue}
      group.addTask {
        let request=URLRequest(url:url,cachePolicy:.returnCacheDataElseLoad,timeoutInterval:4)
        guard let (data,response)=try? await URLSession.shared.data(for:request),
              (response as? HTTPURLResponse)?.statusCode==200,data.count<2000000,
              let source=CGImageSourceCreateWithData(data as CFData,nil),
              let image=CGImageSourceCreateThumbnailAtIndex(source,0,[
                kCGImageSourceCreateThumbnailFromImageAlways:true,
                kCGImageSourceThumbnailMaxPixelSize:120
              ] as CFDictionary) else {return (team.id,nil)}
        return (team.id,UIImage(cgImage:image))
      }
    }
    var badges=[Int:UIImage]()
    for await (id,image) in group {badges[id]=image}
    return badges
  }
}

private struct Provider: TimelineProvider {
  let today: Bool
  func placeholder(in context: Context) -> Entry {
    Entry(date: .now, fixtures: [], message: today ? tr("Jogos de hoje","Today’s matches","Matchs du jour") : tr("Favoritos","Favourites","Favoris"), today: today)
  }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    Task { completion(await load(context.family)) }
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    Task {
      if #available(iOS 26.0, *) {
        async let sync: Void = ScoreSubscription.synchronize()
        let entry = await load(context.family)
        await sync
        schedule(entry, completion)
      } else { schedule(await load(context.family), completion) }
    }
  }
  private func schedule(_ entry: Entry, _ completion: @escaping (Timeline<Entry>) -> Void) {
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
  private func load(_ family: WidgetFamily) async -> Entry {
    let clubs = Set(FavouriteStore.clubs)
    let now = Date()
    func empty(_ message: String) -> Entry { Entry(date: now, fixtures: [], message: message, today: today) }
    if !today && clubs.isEmpty { return empty(tr("Escolhe clubes na app.","Choose clubs in the app.","Choisissez vos clubs dans l’app.")) }
    do {
      let (data, response) = try await URLSession.shared.data(from: URL(string:"https://www.bancada.live/api/matches?league=all&widget=1")!)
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
      let size=capacity(family)
      let pages=max(1,(fixtures.count+size-1)/size)
      let page=family == .accessoryRectangular ? 0 : (FavouriteStore.defaults?.integer(forKey:today ? "todayPage-\(size)" : "clubsPage-\(size)") ?? 0) % pages
      let badges=await loadBadges(fixtures.dropFirst(page*size).prefix(size))
      return Entry(date: now, fixtures: fixtures, message: message, today: today, page:page, badges:badges)
    } catch { return empty(tr("Resultados indisponíveis.","Scores unavailable.","Résultats indisponibles.")) }
  }
}

private struct ClubBadge: View {
  let team: Team
  let image: UIImage?
  let diameter: CGFloat
  var body: some View {
    ZStack {
      Circle().fill(.white.opacity(0.96))
      if let image {
        Image(uiImage:image).resizable().scaledToFit().padding(diameter*0.095)
      } else {
        Text(String(team.tla.prefix(3))).font(.system(size:diameter*0.31,weight:.black,design:.rounded))
          .foregroundStyle(Color.indigo).minimumScaleFactor(0.6)
      }
    }.frame(width:diameter,height:diameter).accessibilityHidden(true)
  }
}

private struct ScoresView: View {
  @Environment(\.widgetFamily) private var family
  let entry: Entry
  private let accentRed = Color(red:1,green:0.49,blue:0.42)
  private var small: Bool { family == .systemSmall }

  private func side(_ team:Team, home:Bool, featured:Bool) -> some View {
    let name = Text(small ? team.tla : team.shortName)
      .font(.system(size:small ? 10 : 13,weight:.semibold,design:.rounded))
      .lineLimit(1).minimumScaleFactor(0.65)
    let badge = ClubBadge(team:team,image:entry.badges[team.id],diameter:featured ? (small ? 35 : 40) : 23)
    return Group {
      if featured {
        VStack(spacing:5) {badge; name}
      } else {
        HStack(spacing:6) {
          if home {name; badge} else {badge; name}
        }
      }
    }.frame(maxWidth:.infinity,alignment:featured ? .center : home ? .trailing : .leading)
      .accessibilityLabel(team.shortName)
  }

  private func match(_ row:Fixture, featured:Bool) -> some View {
    let g=row.game
    return HStack(spacing:small ? 1 : 5) {
      side(g.home,home:true,featured:featured)
      VStack(spacing:1) {
        if g.upcoming {
          Text(row.kickOff,style:.time).font(.system(size:featured ? 17 : 13,weight:.bold,design:.rounded))
          if !entry.today {
            Text(row.kickOff,format:.dateTime.day().month(.abbreviated))
              .font(.system(size:10,weight:.medium)).foregroundStyle(.white.opacity(0.72))
          }
        } else {
          Text("\(g.score.home.map(String.init) ?? "–") : \(g.score.away.map(String.init) ?? "–")")
            .font(.system(size:featured ? 20 : 15,weight:.heavy,design:.rounded))
          HStack(spacing:3) {
            if g.live { Circle().fill(accentRed).frame(width:5,height:5) }
            Text(g.phase).font(.system(size:10,weight:.bold))
          }.foregroundStyle(g.live ? accentRed : Color.white.opacity(0.7))
        }
      }.lineLimit(1).minimumScaleFactor(0.64).frame(width:small ? 47 : 66)
        .padding(.vertical,1).background(g.live ? accentRed.opacity(0.12) : .white.opacity(0.055),in:RoundedRectangle(cornerRadius:8))
      side(g.away,home:false,featured:featured)
    }.frame(maxHeight:.infinity)
  }

  var body: some View {
    let size=capacity(family)
    let pages=max(1,(entry.fixtures.count+size-1)/size)
    let visible=Array(entry.fixtures.dropFirst(entry.page*size).prefix(size))
    VStack(spacing:1) {
      HStack(spacing:5) {
        Image(systemName:entry.today ? "soccerball" : "star.fill").font(.caption2)
        Text(entry.today ? tr("Hoje","Today","Aujourd’hui") : tr("Favoritos","Favourites","Favoris"))
          .font(.system(size:14,weight:.bold,design:.rounded)).lineLimit(1).minimumScaleFactor(0.65)
        Spacer(minLength:0)
        if pages>1 {
          Button(intent:NextGames(page:(entry.page+1)%pages,size:size,today:entry.today)) {
            HStack(spacing:3) {
              Text("\(entry.page+1)/\(pages)").font(.system(size:10,weight:.semibold))
              Image(systemName:"chevron.right.circle.fill").font(.caption)
            }.padding(.vertical,3)
          }.buttonStyle(.plain).accessibilityLabel(tr("Página seguinte","Next page","Page suivante"))
        }
      }.foregroundStyle(Color(red:0.99,green:0.93,blue:0.84))
      if visible.isEmpty {
        Text(entry.message).font(.caption).multilineTextAlignment(.center).frame(maxHeight:.infinity)
      }
      ForEach(visible) { row in
        if row.id != visible.first?.id { Rectangle().fill(.white.opacity(0.10)).frame(height:0.5) }
        match(row,featured:visible.count==1)
      }
      HStack(spacing:3) {
        Image("Seat").resizable().frame(width:14,height:14).clipShape(RoundedRectangle(cornerRadius:3))
        Text("bancada").font(.system(size:11,weight:.black,design:.rounded))
        Spacer(minLength:1)
        Image(systemName:"arrow.clockwise").font(.system(size:8))
        Text(entry.date,style:.time).font(.system(size:10,weight:.medium))
      }.foregroundStyle(.white.opacity(0.7)).lineLimit(1)
    }.foregroundStyle(.white).monospacedDigit()
      .environment(\.locale,Locale(identifier:tr("pt_PT","en_GB","fr_FR")))
      .containerBackground(for:.widget) {
        LinearGradient(colors:[Color(red:0.09,green:0.18,blue:0.32),Color(red:0.025,green:0.065,blue:0.15)],startPoint:.topLeading,endPoint:.bottomTrailing)
      }
  }
}

@available(iOS 26.0, *)
private struct ScorePushHandler: WidgetPushHandler {
  func pushTokenDidChange(_ pushInfo: WidgetPushInfo, widgets: [WidgetInfo]) {
    let kinds = Set(widgets.map(\.kind))
    Task { await ScoreSubscription.register(pushInfo.token, kinds:kinds) }
  }
}

private struct LockScores: View {
  let entry: Entry

  private func team(_ club:Team) -> some View {
    HStack(spacing:4) {
      if let badge = entry.badges[club.id] {
        Image(uiImage:badge).resizable().scaledToFit().frame(width:17,height:17)
      }
      Text(club.shortName).lineLimit(1).minimumScaleFactor(0.7)
    }
  }

  var body: some View {
    VStack(alignment:.leading,spacing:1) {
      if let row = entry.fixtures.first {
        let g = row.game
        HStack(spacing:3) {
          Image(systemName:entry.today ? "soccerball" : "star.fill")
          if g.upcoming {
            if !Calendar.current.isDate(row.kickOff,inSameDayAs:entry.date) {
              Text(row.kickOff,format:.dateTime.day().month(.abbreviated))
            } else { Text(tr("Hoje","Today","Aujourd’hui")) }
            Spacer(minLength:2)
            Text(row.kickOff,style:.time)
          } else {
            Text(g.phase)
            Spacer()
            Image(systemName:"arrow.clockwise")
            Text(entry.date,style:.time)
          }
        }.font(.system(size:10,weight:.bold)).widgetAccentable()
        HStack { team(g.home); Spacer(minLength:2); Text(g.score.home.map(String.init) ?? "–").bold() }
        HStack { team(g.away); Spacer(minLength:2); Text(g.score.away.map(String.init) ?? "–").bold() }
      } else {
        Text("bancada").bold()
        Text(entry.message).font(.caption2).lineLimit(2)
      }
    }.font(.system(size:13,weight:.semibold,design:.rounded)).monospacedDigit()
      .environment(\.locale,Locale(identifier:tr("pt_PT","en_GB","fr_FR")))
      .containerBackground(for:.widget) { Color.clear }
  }
}

private struct WidgetSurface: View {
  @Environment(\.widgetFamily) private var family
  let entry:Entry
  var body: some View {
    if family == .accessoryRectangular { LockScores(entry:entry) }
    else { ScoresView(entry:entry) }
  }
}

private struct TodayWidget: Widget {
  var body: some WidgetConfiguration {

    StaticConfiguration(kind: "BancadaToday", provider: Provider(today:true)) { WidgetSurface(entry:$0) }
      .configurationDisplayName(Text(tr("Jogos de hoje","Today’s matches","Matchs du jour")))
      .description(Text(tr("Jogos e resultados de hoje.","Today’s fixtures and scores.","Les matchs et résultats du jour.")))
      .supportedFamilies([.systemSmall,.systemMedium,.systemLarge,.accessoryRectangular])
  }
}

private struct FavouritesWidget: Widget {
  var body: some WidgetConfiguration {

    StaticConfiguration(kind: "BancadaScores", provider: Provider(today:false)) { WidgetSurface(entry:$0) }
      .configurationDisplayName(Text(tr("Favoritos","Favourites","Favoris")))
      .description(Text(tr("Resultados dos teus clubes.","Your clubs’ scores.","Les résultats de vos clubs.")))
      .supportedFamilies([.systemSmall,.systemMedium,.systemLarge,.accessoryRectangular])
  }
}

@available(iOS 26.0, *)
private struct Pushed<Base: Widget>: Widget {
  let base = Base()
  var body: some WidgetConfiguration { base.body.pushHandler(ScorePushHandler.self) }
}

@main struct BancadaWidgets: WidgetBundle {
  var body: some Widget {
    if #available(iOS 26.0, *) {
      return WidgetBundleBuilder.buildBlock(Pushed<TodayWidget>(), Pushed<FavouritesWidget>())
    } else {
      return WidgetBundleBuilder.buildBlock(TodayWidget(), FavouritesWidget())
    }
  }
}
