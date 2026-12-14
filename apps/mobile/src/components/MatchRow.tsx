import { useDict } from "@/lib/i18n";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getLeague, LIVE_STATUSES, type Dictionary, type Match } from "@bancada/core";
import type { Theme } from "@/lib/theme";
import { Card, Crest } from "./ui";

function timeStr(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dayStr(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function MatchRow({
  match,
  theme,
  dict,
  showDay,
}: {
  match: Match;
  theme: Theme;
  dict: Dictionary;
  showDay?: boolean;
}) {
  const { locale } = useDict();
  const router = useRouter();
  const live = LIVE_STATUSES.includes(match.status);
  const played = match.score.home != null;

  return (
    <Pressable
      accessibilityRole="button"
      style={({pressed}) => ({opacity: pressed ? 0.65 : 1})}
      onPress={() =>
        router.push({ pathname: "/jogo/[id]", params: { id: String(match.id), liga: match.leagueId } })
      }
    >
      <Card
        theme={theme}
        style={{
          padding: 14,
          marginBottom: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          borderColor: live ? theme.live : theme.c.border,
        }}
      >
        <View style={{ width: 78, alignItems: "center", paddingRight: 8, borderRightWidth: 1, borderColor: theme.c.border }}>
          {showDay && <Text numberOfLines={1} adjustsFontSizeToFit style={{color:theme.pitch,fontSize:10,fontWeight:"800",marginBottom:4}}>{getLeague(match.leagueId)?.shortName}</Text>}
          {live ? (
            <Text style={{ color: theme.live, fontWeight: "800", fontSize: 12 }}>
              {match.status === "PAUSED"
                ? dict.match.halftime
                : match.minute != null
                  ? `${match.minute}'`
                  : dict.match.live}
            </Text>
          ) : played ? (
            <Text style={{ color: theme.c.subtext, fontSize: 11, fontWeight: "600" }}>
              {dict.match.finished}{showDay ? "\n" + dayStr(match.utcDate, locale) : ""}
            </Text>
          ) : (
            <>
              <Text style={{ color: theme.c.text, fontWeight: "700", fontSize: 13 }}>
                {timeStr(match.utcDate, locale)}
              </Text>
              {showDay && (
                <Text style={{ color: theme.c.subtext, fontSize: 10 }}>{dayStr(match.utcDate, locale)}</Text>
              )}
            </>
          )}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <TeamLine team={match.home} score={match.score.home} theme={theme} />
          <TeamLine team={match.away} score={match.score.away} theme={theme} />
        </View>
      </Card>
    </Pressable>
  );
}

function TeamLine({
  team,
  score,
  theme,
}: {
  team: Match["home"];
  score: number | null;
  theme: Theme;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Crest team={team} size={22} />
      <Text style={{ flex: 1, color: theme.c.text, fontWeight: "600", fontSize: 15 }} numberOfLines={1}>
        {team.shortName}
      </Text>
      {score != null && (
        <Text style={{ color: theme.c.text, fontWeight: "800", fontVariant: ["tabular-nums"], fontSize: 19 }}>{score}</Text>
      )}
    </View>
  );
}
