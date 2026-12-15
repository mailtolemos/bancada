import {LeagueChips} from "@/components/LeagueChips";
import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { activeLeagues, LIVE_STATUSES } from "@bancada/core";
import { api } from "@/lib/api";
import { useTheme, cream, red } from "@/lib/theme";
import { useDict } from "@/lib/i18n";
import { usePolling } from "@/lib/usePolling";
import { MatchRow } from "@/components/MatchRow";
import { SectionTitle } from "@/components/ui";

export default function MatchesScreen() {
  const theme = useTheme();
  const dict = useDict();
  const [offset, setOffset] = useState(0);
  const [live, setLive] = useState(false);
  const [league, setLeague] = useState("");
  const { data, loading, refreshing, refresh } = usePolling(() => api.matches("all"), 20000);
  const days = Array.from({length:18}, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i - 7);
    return date;
  });
  const dateRail = useRef<ScrollView>(null);
  const selected = days[offset + 7];
  const matches = (data ?? []).filter(match => live ? LIVE_STATUSES.includes(match.status)
    : new Date(match.utcDate).toDateString() === selected.toDateString());
  const leagues = activeLeagues().filter(l => matches.some(m => m.leagueId === l.id));
  const groups = leagues.filter(l => !league || league === l.id);
  const nextGames = league && !live && !groups.length ? (data??[]).filter(m=>m.leagueId===league && Date.parse(m.utcDate)>Date.now() && ["TIMED","SCHEDULED"].includes(m.status))
    .sort((a,b)=>a.utcDate.localeCompare(b.utcDate)).slice(0,8):[];
  function choose(day: number, liveOnly = false) {
    setOffset(day);
    setLive(liveOnly);

  }
  return <View style={{ flex:1 }}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} ref={dateRail} onLayout={event => dateRail.current?.scrollTo({x: Math.max(0, 508-event.nativeEvent.layout.width/2), animated:false})}
      contentContainerStyle={{paddingHorizontal:16,gap:6,paddingVertical:10}}>
      {days.map((day,i) => {
        const chosen = !live && i === offset+7;
        return <Pressable key={i} accessibilityRole="button" accessibilityState={{selected:chosen}} onPress={() => choose(i-7)}
          style={{width:60,borderRadius:17,alignItems:"center",paddingVertical:11,gap:4,backgroundColor:chosen ? red : theme.c.card}}>
          <Text style={{fontWeight:"700",fontSize:12,color:chosen ? cream : theme.c.subtext}}>{i === 7 ? dict.common.today : day.toLocaleDateString(dict.locale,{weekday:"short"})}</Text>
          <Text style={{fontWeight:"900",fontSize:21,color:chosen ? cream : theme.c.text}}>{day.getDate()}</Text>
        </Pressable>;
      })}
    </ScrollView>
    <View style={{flexDirection:"row",alignItems:"center",marginHorizontal:16,gap:12,marginBottom:8}}>
      <LeagueChips theme={theme} current={league} onChange={setLeague} all/>
      <Pressable onPress={()=>choose(offset,!live)} style={{paddingVertical:14}}>
        <Text style={{color:theme.live,fontWeight:"900"}}>{live ? "✓ " : "● "}{dict.match.live}</Text>
      </Pressable>
    </View>
    <ScrollView key={String(offset)+league+live} contentContainerStyle={{paddingHorizontal:16,paddingBottom:40}}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.pitch}/>}>
      {loading ? <ActivityIndicator color={theme.pitch}/> : !data ? <Text style={{color:theme.pitch}} onPress={refresh}>{dict.common.error} ↻</Text>
        : !groups.length ? <Text style={{color:theme.c.subtext,textAlign:"center",padding:24}}>{live ? dict.home.noLive : dict.home.noMatchesDay}</Text>
        : groups.map(l => <View key={l.id}>
          <SectionTitle theme={theme}>{l.shortName}</SectionTitle>
          {matches.filter(m => m.leagueId === l.id).sort((a,b) => a.utcDate.localeCompare(b.utcDate))
            .map(m => <MatchRow key={m.id} match={m} theme={theme} dict={dict} />)}
        </View>)}
      {nextGames.length>0 && <View>
        <SectionTitle theme={theme}>{dict.home.upcoming}</SectionTitle>
        {nextGames.map(m=><MatchRow key={m.id} match={m} dict={dict} theme={theme} showDay/>)}
      </View>}
    </ScrollView>
  </View>;
}
