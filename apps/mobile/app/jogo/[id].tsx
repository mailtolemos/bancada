import { NewsRow } from "@/components/NewsRow";
import { clubMetaForTeamName } from "@bancada/core";
import { Scoreboard } from "@/components/Scoreboard";
import { TeamAlert } from "@/components/TeamAlert";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { type MatchDetail, type MatchEvent } from "@bancada/core";
import { api } from "@/lib/api";
import { useTheme, type Theme } from "@/lib/theme";
import { useDict } from "@/lib/i18n";
import { usePolling } from "@/lib/usePolling";
import { Ionicons } from "@expo/vector-icons";
import { Card, SectionTitle } from "@/components/ui";
import type { Dictionary } from "@bancada/core";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

const EVENT_ICON: Record<MatchEvent["type"], { name: IoniconName; color?: string }> = {
  GOAL: { name: "football" },
  OWN_GOAL: { name: "football", color: "#dc2626" },
  PENALTY_GOAL: { name: "football" },
  PENALTY_MISSED: { name: "close-circle", color: "#dc2626" },
  YELLOW: { name: "square", color: "#f59e0b" },
  RED: { name: "square", color: "#dc2626" },
  SUB: { name: "swap-horizontal", color: "#3b82f6" },
  VAR: { name: "tv-outline" },
  KICKOFF: { name: "play", color: "#249157" },
  HALFTIME: { name: "pause" },
  FULLTIME: { name: "stop" },
};

export default function MatchScreen() {
  const { id, liga } = useLocalSearchParams<{ id: string; liga?: string }>();
  const theme = useTheme();
  const dict = useDict();
  const { data: match, loading, refreshing, refresh } = usePolling(
    () => api.match(Number(id), liga),
    15_000,
    JSON.stringify([id, liga])
  );

  if (loading) {
    return <ActivityIndicator color={theme.pitch} style={{ marginTop: 48 }} />;
  }

  if (!match) return <Text accessibilityRole="button" onPress={refresh} style={{padding:24,color:theme.pitch}}>{dict.common.error} ↻</Text>;

  const tr = (pt:string,en:string,fr:string) => dict.language==="pt"?pt:dict.language==="fr"?fr:en;
  const official = match.lineups?.filter(x=>x.startXI.length===11);
  const xis = official?.length ? official : match.projections ?? [];
  const prices = match.prices && Date.now()-Date.parse(match.prices.fetched)<(match.prices.live?90000:600000) ? match.prices : null;
  return (
    <ScrollView
      style={{ backgroundColor: theme.c.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.pitch} />}
    >
      <Scoreboard match={match} detail />
      {<Text style={{color:theme.c.subtext,textAlign:"center",marginTop:10}}>{dict.match.referee} · {match.referee || tr("Sem informação","Unavailable","Indisponible")}</Text>}
      <View style={{ flexDirection:"row", marginTop:14, gap:10 }}>
        <View style={{flex:1}}><TeamAlert team={match.home}/></View>
        <View style={{flex:1}}><TeamAlert team={match.away}/></View>
      </View>
      {prices && <View>
        <SectionTitle theme={theme}>{prices.live ? tr("Odds ao vivo","Live odds","Cotes en direct") : tr("Odds pré-jogo","Pre-match odds","Cotes avant-match")}</SectionTitle>
        <Card theme={theme} style={{padding:14}}>
          <View style={{flexDirection:"row"}}>
            {[match.home.shortName,tr("Empate","Draw","Nul"),match.away.shortName].map((label,i)=>
              <View key={i} style={{flex:1,alignItems:"center",gap:4}}>
                <Text numberOfLines={1} style={{color:theme.c.subtext,fontSize:12}}>{label}</Text>
                <Text style={{color:theme.c.text,fontWeight:"800",fontSize:20,fontVariant:["tabular-nums"]}}>{prices.decimal[i].toLocaleString(dict.locale,{minimumFractionDigits:2,maximumFractionDigits:2})}</Text>
              </View>)}
          </View>
          <Text style={{marginTop:12,textAlign:"center",fontSize:11,color:theme.c.subtext}}>{prices.source} · ESPN · {tr("Consulta","Checked","Consulté")} {new Date(prices.fetched).toLocaleTimeString(dict.locale)}</Text>
        </Card>
      </View>}
      {/* Onze inicial */}
      {xis.length > 0 && (
        <>
          <SectionTitle theme={theme}>{official?.length ? dict.match.lineups : tr("Onze provável · último jogo","Projected XI · last match","Onze probable · dernier match")}</SectionTitle>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {xis.map((lineup) => {
              const team = lineup.teamId === match.home.id ? match.home : match.away;
              return (
                <Card key={lineup.teamId} theme={theme} style={{ flex: 1, padding: 12 }}>
                  <Text style={{ color: theme.c.text, fontWeight: "800", fontSize: 13 }}>
                    {team.shortName}{" "}
                    <Text style={{ color: theme.c.subtext, fontWeight: "500", fontSize: 11 }}>
                      {lineup.formation ?? ""}
                    </Text>
                  </Text>
                  {lineup.startXI.map((p) => (
                    <Text
                      key={`${p.id}-${p.name}`}
                      style={{ color: theme.c.text, fontSize: 12, marginTop: 5 }}
                      numberOfLines={2}
                    >
                      <Text style={{ color: theme.c.subtext, fontWeight: "700" }}>
                        {p.number ?? "–"}{" "}
                      </Text>
                      {p.name}
                    </Text>
                  ))}
                </Card>
              );
            })}
          </View>
        </>
      )}
      {/* Eventos */}
      {match.events.length > 0 && (
        <>
          <SectionTitle theme={theme}>{dict.match.events}</SectionTitle>
          <Card theme={theme} style={{ padding: 12 }}>
            {[...match.events]
              .sort((a, b) => b.minute - a.minute)
              .map((e, i) => (
                <EventLine key={i} event={e} match={match} theme={theme} dict={dict} />
              ))}
          </Card>
        </>
      )}

      {/* Estatísticas */}
      {match.stats && match.stats.length >= 2 && (
        <>
          <SectionTitle theme={theme}>{dict.match.stats}</SectionTitle>
          <Card theme={theme} style={{ padding: 14, gap: 10 }}>
            <StatBars match={match} theme={theme} dict={dict} />
          </Card>
        </>
      )}

      {!!match.commentary?.length && <><SectionTitle theme={theme}>{dict.t("commentary")} · ESPN</SectionTitle>
        <Card theme={theme} style={{padding:14,gap:12}}>{match.commentary.slice(0,30).map(c =>
          <Text key={c.sequence} style={{color:theme.c.text,lineHeight:21}}><Text style={{fontWeight:"800"}}>{c.clock}  </Text>{c.text}</Text>)}</Card></>}
      <ClubNews key={match.id} match={match} />
    </ScrollView>
  );
}

function EventLine({
  event,
  match,
  theme,
  dict,
}: {
  event: MatchEvent;
  match: MatchDetail;
  theme: Theme;
  dict: Dictionary;
}) {
  if (event.teamId == null) {
    const label =
      event.type === "KICKOFF"
        ? dict.match.kickoff
        : event.type === "HALFTIME"
          ? dict.match.halftime
          : dict.match.fulltime;
    return (
      <Text
        style={{
          color: theme.c.subtext,
          fontSize: 11,
          fontWeight: "700",
          textAlign: "center",
          marginVertical: 6,
        }}
      >
        {label}
      </Text>
    );
  }
  const isHome = event.teamId === match.home.id;
  return (
    <View
      style={{
        flexDirection: isHome ? "row" : "row-reverse",
        alignItems: "center",
        gap: 8,
        marginVertical: 4,
      }}
    >
      <Text style={{ color: theme.c.subtext, fontWeight: "700", fontSize: 12, width: 40, textAlign: isHome ? "left" : "right" }}>
        {event.minute}'{event.extraMinute ? `+${event.extraMinute}` : ""}
      </Text>
      <Ionicons
        name={EVENT_ICON[event.type].name}
        size={14}
        color={EVENT_ICON[event.type].color ?? theme.c.text}
      />
      <Text style={{ color: theme.c.text, fontSize: 13, fontWeight: "600", flex: 1, textAlign: isHome ? "left" : "right" }} numberOfLines={1}>
        {event.player}
        {event.assist ? <Text style={{ color: theme.c.subtext }}> · {event.assist}</Text> : null}
      </Text>
    </View>
  );
}

function StatBars({ match, theme, dict }: { match: MatchDetail; theme: Theme; dict: Dictionary }) {
  const home = match.stats!.find((s) => s.teamId === match.home.id) ?? match.stats![0];
  const away = match.stats!.find((s) => s.teamId === match.away.id) ?? match.stats![1];
  const rows: Array<{ label: string; h: number | null; a: number | null; pct?: boolean }> = [
    { label: dict.match.possession, h: home.possession, a: away.possession, pct: true },
    { label: dict.match.shots, h: home.shots, a: away.shots },
    { label: dict.match.shotsOnTarget, h: home.shotsOnTarget, a: away.shotsOnTarget },
    { label: dict.match.corners, h: home.corners, a: away.corners },
    { label: dict.match.fouls, h: home.fouls, a: away.fouls },
  ];
  return (
    <>
      {rows
        .filter((r) => r.h != null || r.a != null)
        .map((r) => {
          const h = r.h ?? 0;
          const a = r.a ?? 0;
          const total = h + a || 1;
          return (
            <View key={r.label}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                <Text style={{ color: theme.c.text, fontWeight: "800", fontSize: 12 }}>
                  {h}
                  {r.pct ? "%" : ""}
                </Text>
                <Text style={{ color: theme.c.subtext, fontSize: 10, fontWeight: "700" }}>
                  {r.label.toUpperCase()}
                </Text>
                <Text style={{ color: theme.c.text, fontWeight: "800", fontSize: 12 }}>
                  {a}
                  {r.pct ? "%" : ""}
                </Text>
              </View>
              <View style={{ flexDirection: "row", height: 5, borderRadius: 3, overflow: "hidden", gap: 2 }}>
                <View style={{ flex: h / total, backgroundColor: theme.pitch }} />
                <View style={{ flex: a / total, backgroundColor: "#8995CE" }} />
              </View>
            </View>
          );
        })}
    </>
  );
}

function ClubNews({match}:{match:MatchDetail}) {
  const theme=useTheme();
  const dict=useDict();
  const {data}=usePolling(()=>api.news(),180000);
  const seen=new Set<string>();
  return <>{[match.home,match.away].map(team=>{
    const slug=clubMetaForTeamName(team.name).slug;
    const stories=(data??[]).filter(n=>!seen.has(n.link) && Date.parse(n.publishedAt)>Date.now()-7*86400000 &&
      (n.clubs.includes(slug) || (team.name.length>=4 && (n.title+" "+(n.snippet??"")).toLowerCase().includes(team.name.toLowerCase())))).slice(0,3);
    stories.forEach(n=>seen.add(n.link));
    return stories.length ? <View key={team.id}>
      <SectionTitle theme={theme}>{dict.language==="pt"?"Notícias":dict.language==="fr"?"Actualités":"News"} · {team.name}</SectionTitle>
      {stories.map(item=><NewsRow key={item.link} item={item} theme={theme}/>)}
    </View>:null;
  })}</>;
}
