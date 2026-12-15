import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { LIVE_STATUSES, type Match } from "@bancada/core";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/lib/api";
import { favourites } from "@/lib/favourites";
import { useTheme } from "@/lib/theme";
import { useDict } from "@/lib/i18n";
import { usePolling } from "@/lib/usePolling";
import { MatchRow } from "@/components/MatchRow";
import { NewsRow } from "@/components/NewsRow";
import { Scoreboard } from "@/components/Scoreboard";
import { SectionTitle } from "@/components/ui";

export default function HomeScreen() {
  const theme = useTheme();
  const dict = useDict();
  const router = useRouter();
  const [clubs, setClubs] = useState<number[]>([]);
  useFocusEffect(useCallback(() => { favourites?.favourites().then(setClubs); }, []));
  const games = usePolling(() => api.matches("all"), 20000);
  const news = usePolling(() => api.news(), 180000);
  const follows = (m: Match) => clubs.includes(m.home.id) || clubs.includes(m.away.id);
  const matches = [...(games.data ?? [])].sort((a,b) => a.utcDate.localeCompare(b.utcDate));
  const live = matches.filter(m => LIVE_STATUSES.includes(m.status));
  const next = matches.filter(m => ["SCHEDULED","TIMED"].includes(m.status) && Date.parse(m.utcDate) > Date.now() - 3600000);
  const results = matches.filter(m => m.status === "FINISHED").reverse();
  const mine = [...live, ...next, ...results].filter(follows);
  const major=/^(Benfica|Sporting CP|FC Porto|Braga|Real Madrid|Barcelona|Atlético Madrid|Liverpool|Arsenal|Manchester City|Manchester United|Chelsea|Tottenham Hotspur|Paris Saint-Germain|Bayern Munich|Borussia Dortmund|Juventus|AC Milan|Internazionale|Inter Milan|Napoli|AS Roma|Ajax|PSV Eindhoven)$/i;
  const weight:Record<string,number>={"champions-league":10,"europa-league":7,"conference-league":5,"primeira-liga":6,"premier-league":6,"la-liga":6,"serie-a":5,bundesliga:5,"ligue-1":4};
  const rank=(m:Match)=>(weight[m.leagueId]??1)+[m.home,m.away].filter(t=>major.test(t.name)).length*7+(LIVE_STATUSES.includes(m.status)?3:0);
  const today=new Date().toDateString();
  const big=matches.filter(m=>new Date(m.utcDate).toDateString()===today && ["TIMED","SCHEDULED","IN_PLAY","PAUSED","FINISHED"].includes(m.status))
    .sort((a,b)=>rank(b)-rank(a));
  const hero=live.find(follows)??big[0]??live[0]??mine[0]??next[0]??results[0];
  const highlights=big.filter(m=>m.id!==hero?.id).slice(0,4);
  const sections = [
    {title:dict.language==="pt"?"Destaques de hoje":dict.language==="fr"?"À l’affiche aujourd’hui":"Today’s top matches",rows:highlights,limit:4},
    { title: dict.home.myClubs, rows: mine, limit: 4 },
    { title: dict.home.liveNow, rows: live.filter(m => !follows(m)), limit: 8 },
    { title: dict.home.upcoming, rows: next.filter(m => !follows(m)), limit: 5 },
    { title: dict.home.recent, rows: results.filter(m => !follows(m)), limit: 3 },
  ];
  return <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 44 }}
    refreshControl={<RefreshControl refreshing={games.refreshing} onRefresh={() => { games.refresh(); news.refresh(); }} tintColor={theme.pitch} />}>
    <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 14 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.pitch, fontWeight: "800", fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase" }}>
          {new Date().toLocaleDateString(dict.locale, { weekday: "long", day: "numeric", month: "long" })}
        </Text>
        <Text style={{ color: theme.c.text, fontSize: 34, letterSpacing: -1.4, fontWeight: "900" }}>{dict.common.today}</Text>
      </View>
      <Pressable accessibilityLabel={dict.t("manage")} onPress={() => router.navigate("/clubes")}
        style={{ padding: 13, backgroundColor: theme.c.card, borderRadius: 25 }}>
        <Ionicons name="notifications-outline" color={theme.c.text} size={23} />
      </Pressable>
    </View>
    {games.loading ? <ActivityIndicator color={theme.pitch} /> : hero ? <Scoreboard match={hero} /> :
      <Text onPress={games.refresh} style={{ padding: 18, color: theme.pitch }}>{dict.common.error} ↻</Text>}
    {!clubs.length && <Pressable onPress={() => router.navigate("/clubes")}
      style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 16 }}>
      <Ionicons name="star-outline" color={theme.pitch} size={21} />
      <Text style={{ flex: 1, color: theme.pitch, fontWeight: "700" }}>{dict.t("choose")}</Text>
      <Ionicons name="arrow-forward" color={theme.pitch} size={18} />
    </Pressable>}
    {sections.map(section => {
      const rows = section.rows.filter(m => m.id !== hero?.id && (section.rows===highlights || !highlights.includes(m))).slice(0, section.limit);
      return rows.length ? <View key={section.title}>
        <SectionTitle theme={theme}>{section.title}</SectionTitle>
        {rows.map(match => <MatchRow key={match.id} match={match} dict={dict} theme={theme} showDay />)}
      </View> : null;
    })}
    {!!news.data?.length && <SectionTitle theme={theme}>{dict.home.latestNews}</SectionTitle>}
    {news.data?.slice(0,4).map((item,i) => <NewsRow key={item.id} theme={theme} item={item} featured={i === 0} />)}
  </ScrollView>;
}
