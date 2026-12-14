import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getLeague, LIVE_STATUSES, type Match, type TeamRef } from "@bancada/core";
import { lime } from "@/lib/theme";
import { useDict } from "@/lib/i18n";
import { Crest } from "./ui";

export function Scoreboard({ match, detail = false }: { match: Match; detail?: boolean }) {
  const router = useRouter();
  const dict = useDict();
  const date = new Date(match.utcDate);
  const live = LIVE_STATUSES.includes(match.status);
  const label = ({ POSTPONED: dict.match.postponed, CANCELLED: dict.match.cancelled, SUSPENDED: dict.match.suspended, AWARDED: dict.t("awarded") } as Record<string,string>)[match.status] ?? (match.status === "PAUSED" ? dict.match.halftime : live
    ? match.minute == null ? dict.match.live : match.minute + "′"
    : match.status === "FINISHED" ? dict.match.finished : date.toLocaleDateString(dict.locale, { weekday: "short", day: "numeric", month: "short" }));
  const result = match.score.home != null && match.score.away != null
    ? [match.score.home, match.score.away].join(" – ")
    : date.toLocaleTimeString(dict.locale, { hour: "2-digit", minute: "2-digit" });
  return (
    <Pressable disabled={detail} accessibilityRole={detail ? "summary" : "button"}
      onPress={() => router.push({ pathname: "/jogo/[id]", params: { id: match.id, liga: match.leagueId } })}
      style={{ backgroundColor: "#191E49", borderRadius: 24, overflow: "hidden", padding: 18, gap: 20 }}>
      <View pointerEvents="none" style={{ position: "absolute", right: -120, top: -110, width: 360, height: 360,
        borderRadius: 180, borderWidth: 48, borderColor: "#332F78", backgroundColor: "#26275F" }} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", flexShrink: 1 }}>{getLeague(match.leagueId)?.shortName}</Text>
        <Text style={{ color: lime, fontWeight: "800", fontSize: 12 }}>{live ? "●  " : ""}{label}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Side team={match.home} />
        <View style={{ flex: 1.15, alignItems: "center", gap: 4 }}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: "white", fontSize: 40, fontWeight: "900", letterSpacing: -1.5, fontVariant: ["tabular-nums"] }}>{result}</Text>
          {match.halfTimeScore.home != null && <Text style={{ color: "#DADFFB", fontSize: 11 }}>{dict.match.halftime}  {match.halfTimeScore.home} – {match.halfTimeScore.away}</Text>}
        </View>
        <Side team={match.away} />
      </View>
      <Text style={{ color: "#D3D7F2", textAlign: "center", fontSize: 12 }}>{[date.toLocaleDateString(dict.locale), match.venue].filter(Boolean).join("   ·   ")}</Text>
    </Pressable>
  );
}

function Side({ team }: { team: TeamRef }) {
  return <View style={{ flex: 1, alignItems: "center", gap: 10 }}>
    <View style={{ backgroundColor: "white", padding: 9, borderRadius: 36 }}><Crest team={team} size={44} /></View>
    <Text numberOfLines={2} style={{ color: "white", fontWeight: "800", fontSize: 14, textAlign: "center" }}>{team.shortName}</Text>
  </View>;
}
