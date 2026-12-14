import { useDict } from "@/lib/i18n";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { clubMetaForTeamName, type TeamRef } from "@bancada/core";
import { api } from "@/lib/api";
import { favourites } from "@/lib/favourites";
import { useTheme } from "@/lib/theme";
import { usePolling } from "@/lib/usePolling";
import { Crest } from "@/components/ui";
import { TeamAlert } from "@/components/TeamAlert";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

export default function ClubsScreen() {
  const dict = useDict();
  const theme = useTheme();
  const router = useRouter();
  const [query, search] = useState("");
  const [ids, setIds] = useState<number[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [testing, setTesting] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [alerts, setAlerts] = useState<number[]>([]);
  const matches = usePolling(() => api.matches("all"));
  const league = usePolling(() => api.standings());
  useFocusEffect(useCallback(() => {
    favourites?.favourites().then(setIds);
    favourites?.alertTeams().then(setAlerts);
    const check = () => favourites?.reminderStatus().then(setConfirmed);
    check();
    const timer = setInterval(check, 5000);
    return () => clearInterval(timer);
  }, []));
  const teams = new Map<number, TeamRef>();
  for (const row of league.data ?? []) teams.set(row.team.id, row.team);
  for (const match of matches.data ?? []) {
    teams.set(match.home.id, match.home);
    teams.set(match.away.id, match.away);
  }
  const inPortugal = new Set(league.data?.map(row => row.team.id));
  const followed = (id: number) => ids.includes(id) || alerts.includes(id);
  const rank = (id: number) => followed(id) ? 0 : inPortugal.has(id) ? 1 : 2;
  const rows = [...teams.values()].filter(team => (!onlyMine || followed(team.id)) &&
    normalize(team.name + " " + team.shortName + " " + team.tla).includes(normalize(query.trim())))
    .sort((a,b) => rank(a.id) - rank(b.id) || a.shortName.localeCompare(b.shortName, dict.locale));

  async function test() {
    if (!favourites || testing) return;
    setTesting(true);
    try {
      const current = await favourites.alertTeams();
      setAlerts(current);
      if (!current.length) return Alert.alert(dict.t("select"), dict.t("bell"));
      if (!(await favourites.reminders(true))) return Alert.alert(dict.t("disabled"), dict.t("permission"), [
        {text:dict.t("cancel")}, {text:dict.t("settings"), onPress: () => Linking.openSettings()},
      ]);
      await favourites.testPush();
      setConfirmed(true);
      Alert.alert(dict.t("accepted"), dict.t("check"));
    } catch { Alert.alert(dict.t("failed"), dict.t("wait")); }
    finally { setTesting(false); }
  }

  return <View style={{ flex: 1, paddingHorizontal: 16 }}>
    {favourites && <View style={{ paddingVertical:12, gap:10 }}>
      <Text style={{ color: theme.c.subtext, lineHeight:20 }}>{dict.t("hint")}</Text>
      {!!alerts.length && <Text style={{color:confirmed ? theme.pitch : theme.live,fontWeight:"700"}}>
        {confirmed ? dict.t("confirmed") : dict.t("pending")} · {alerts.length} {alerts.length === 1 ? dict.t("club") : dict.t("clubs")}
      </Text>}
      <View style={{flexDirection:"row",gap:10}}>
        <Pressable onPress={() => setOnlyMine(!onlyMine)} style={{flex:1,padding:13,borderRadius:14,backgroundColor:theme.c.card}}>
          <Text style={{color:theme.c.text,fontWeight:"700",textAlign:"center"}}>{onlyMine ? dict.t("everyone") : dict.t("following")}</Text>
        </Pressable>
        <Pressable disabled={testing} onPress={test} style={{flex:1,padding:13,borderRadius:14,backgroundColor:theme.pitch}}>
          {testing ? <ActivityIndicator color={theme.c.bg}/> : <Text style={{color:theme.c.bg,fontWeight:"800",textAlign:"center"}}>{dict.t("test")}</Text>}
        </Pressable>
      </View>
    </View>}
    <TextInput autoCorrect={false} clearButtonMode="while-editing" value={query} onChangeText={search} placeholder={dict.t("search")}
      placeholderTextColor={theme.c.subtext} style={{backgroundColor:theme.c.chip,color:theme.c.text,padding:14,borderRadius:15,marginBottom:10,fontSize:16}} />
    <FlatList keyboardShouldPersistTaps="handled" data={rows} keyExtractor={team => String(team.id)}
      refreshing={matches.refreshing} onRefresh={() => { matches.refresh(); league.refresh(); }}
      ListEmptyComponent={matches.loading ? <ActivityIndicator color={theme.pitch}/> : <Text style={{color:theme.c.subtext,padding:16}}>{dict.t("empty")}</Text>}
      renderItem={({item}) => <View style={{flexDirection:"row",alignItems:"center",paddingVertical:9,borderBottomWidth:1,borderColor:theme.c.border}}>
        <Pressable style={{flex:1,flexDirection:"row",alignItems:"center",gap:12,minHeight:48}}
          onPress={() => router.push({pathname:"/clube/[slug]",params:{slug:clubMetaForTeamName(item.name).slug,teamId:String(item.id)}})}>
          <Crest team={item} size={32} />
          <Text style={{flex:1,color:theme.c.text,fontWeight:"700",fontSize:16}}>{item.shortName}</Text>
        </Pressable>
        {favourites && <Pressable accessibilityLabel={dict.t("favourite")+" · "+item.shortName} accessibilityRole="switch" accessibilityState={{checked:ids.includes(item.id)}}
          style={{padding:12}} onPress={async () => { if (favourites) setIds(await favourites.setFavourite(item.id,!ids.includes(item.id))); }}>
          <Ionicons name={ids.includes(item.id) ? "star" : "star-outline"} size={22} color={ids.includes(item.id) ? theme.pitch : theme.c.subtext} />
        </Pressable>}
        <TeamAlert compact team={item} onChange={setAlerts} />
      </View>} />
  </View>;
}
