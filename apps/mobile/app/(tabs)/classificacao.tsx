import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, Pressable, View } from "react-native";
import { DEFAULT_LEAGUE } from "@bancada/core";
import { api } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { useDict } from "@/lib/i18n";
import { usePolling } from "@/lib/usePolling";
import { Crest } from "@/components/ui";
import { StandingsList } from "@/components/StandingsList";
import { LeagueChips } from "@/components/LeagueChips";

export default function StandingsScreen() {
  const theme = useTheme();
  const dict = useDict();
  const [league, setLeague] = useState<string>(DEFAULT_LEAGUE);
  const [players, showPlayers] = useState(false);
  const scorers = usePolling(() => players ? api.scorers(league) : Promise.resolve([]), undefined, league + players);
  const { data, loading, refreshing, refresh } = usePolling(() => api.groups(league), undefined, league);

  return (
    <ScrollView
      style={{ backgroundColor: theme.c.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={players ? scorers.refreshing : refreshing} onRefresh={players ? scorers.refresh : refresh} tintColor={theme.pitch} />}
    >
      <LeagueChips current={league} onChange={id=>{setLeague(id);showPlayers(false)}} theme={theme} />
      <View style={{flexDirection:"row",gap:18,marginBottom:12}}>
        {(["liga-3","segunda-liga"].includes(league)?[dict.nav.standings]:[dict.nav.standings, dict.nav.scorers]).map((title,i) => <Pressable key={title} onPress={() => showPlayers(i === 1)}
          style={{paddingVertical:12,borderBottomWidth:3,borderColor:players === (i===1) ? theme.pitch : "transparent"}}>
          <Text style={{fontWeight:"800",fontSize:16,color:players === (i===1) ? theme.pitch : theme.c.subtext}}>{title}</Text>
        </Pressable>)}
      </View>
      {players && !scorers.loading ? scorers.data?.length ? scorers.data.map((row,i) =>
        <View key={row.team.id+"-"+row.player.id+"-"+i} style={{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:14,borderBottomWidth:1,borderColor:theme.c.border}}>
          <Text style={{color:theme.c.subtext,width:22}}>{i+1}</Text>
          <Crest team={row.team} size={30}/>
          <View style={{flex:1}}>
            <Text style={{color:theme.c.text,fontWeight:"700",fontSize:16}}>{row.player.name}</Text>
            <Text style={{color:theme.c.subtext,fontSize:13}}>{row.team.shortName}</Text>
          </View>
          <Text style={{color:theme.pitch,fontSize:20,fontWeight:"900"}}>{row.goals}</Text>
        </View>) : <Text style={{color:theme.c.subtext}} onPress={scorers.refresh}>{dict.t("scorersEmpty")} ↻</Text>
      : loading || players ? (
        <ActivityIndicator color={theme.pitch} style={{ marginVertical: 32 }} />
      ) : (
        !data?.length ? <Text onPress={refresh} style={{color:theme.c.subtext}}>{dict.t("standingsEmpty")} ↻</Text> : data.map((group,i)=><View key={i} style={{marginBottom:16}}>
          {group.name && <Text style={{fontWeight:"800",color:theme.pitch,marginBottom:8}}>{group.name.replace("Group ",dict.language==="pt"?"Série ":dict.language==="fr"?"Groupe ":"Group ")}</Text>}
          <StandingsList
          standings={group.rows}
          theme={theme}
          dict={dict}
          linkClubs={league === DEFAULT_LEAGUE}
        /></View>)
      )}
    </ScrollView>
  );
}
