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
    .sort((a,b) => rank(a.id) - rank(b.id) || a.shortName.localeCompare(b.shortName, "pt"));

  async function test() {
    if (!favourites || testing) return;
    setTesting(true);
    try {
      const current = await favourites.alertTeams();
      setAlerts(current);
      if (!current.length) return Alert.alert("Escolhe um clube", "Toca no sino junto ao nome do clube para receber alertas.");
      if (!(await favourites.reminders(true))) return Alert.alert("Notificações desativadas", "Ativa as notificações no iPhone.", [
        {text:"Cancelar"}, {text:"Definições", onPress: () => Linking.openSettings()},
      ]);
      await favourites.testPush();
      setConfirmed(true);
      Alert.alert("Teste aceite pela Apple", "Confirma se recebeste a notificação. Se não aparecer, verifica os modos de concentração e os avisos da Bancada.");
    } catch { Alert.alert("Teste falhou", "Verifica a ligação e tenta novamente daqui a um minuto."); }
    finally { setTesting(false); }
  }

  return <View style={{ flex: 1, paddingHorizontal: 16 }}>
    {favourites && <View style={{ paddingVertical:12, gap:10 }}>
      <Text style={{ color: theme.c.subtext, lineHeight:20 }}>A estrela dá prioridade ao clube e adiciona-o ao widget. O sino ativa os alertas de jogo.</Text>
      {!!alerts.length && <Text style={{color:confirmed ? theme.pitch : theme.live,fontWeight:"700"}}>
        {confirmed ? "Registo confirmado" : "Registo por confirmar"} · {alerts.length} {alerts.length === 1 ? "clube" : "clubes"}
      </Text>}
      <View style={{flexDirection:"row",gap:10}}>
        <Pressable onPress={() => setOnlyMine(!onlyMine)} style={{flex:1,padding:13,borderRadius:14,backgroundColor:theme.c.card}}>
          <Text style={{color:theme.c.text,fontWeight:"700",textAlign:"center"}}>{onlyMine ? "Ver todos" : "A seguir"}</Text>
        </Pressable>
        <Pressable disabled={testing} onPress={test} style={{flex:1,padding:13,borderRadius:14,backgroundColor:theme.pitch}}>
          {testing ? <ActivityIndicator color={theme.c.bg}/> : <Text style={{color:theme.c.bg,fontWeight:"800",textAlign:"center"}}>Testar alertas</Text>}
        </Pressable>
      </View>
    </View>}
    <TextInput autoCorrect={false} clearButtonMode="while-editing" value={query} onChangeText={search} placeholder="Procurar clube"
      placeholderTextColor={theme.c.subtext} style={{backgroundColor:theme.c.chip,color:theme.c.text,padding:14,borderRadius:15,marginBottom:10,fontSize:16}} />
    <FlatList keyboardShouldPersistTaps="handled" data={rows} keyExtractor={team => String(team.id)}
      refreshing={matches.refreshing} onRefresh={() => { matches.refresh(); league.refresh(); }}
      ListEmptyComponent={matches.loading ? <ActivityIndicator color={theme.pitch}/> : <Text style={{color:theme.c.subtext,padding:16}}>Sem clubes para mostrar.</Text>}
      renderItem={({item}) => <View style={{flexDirection:"row",alignItems:"center",paddingVertical:9,borderBottomWidth:1,borderColor:theme.c.border}}>
        <Pressable style={{flex:1,flexDirection:"row",alignItems:"center",gap:12,minHeight:48}}
          onPress={() => router.push({pathname:"/clube/[slug]",params:{slug:clubMetaForTeamName(item.name).slug,teamId:String(item.id)}})}>
          <Crest team={item} size={32} />
          <Text style={{flex:1,color:theme.c.text,fontWeight:"700",fontSize:16}}>{item.shortName}</Text>
        </Pressable>
        {favourites && <Pressable accessibilityLabel={"Favorito · "+item.shortName} accessibilityRole="switch" accessibilityState={{checked:ids.includes(item.id)}}
          style={{padding:12}} onPress={async () => { if (favourites) setIds(await favourites.setFavourite(item.id,!ids.includes(item.id))); }}>
          <Ionicons name={ids.includes(item.id) ? "star" : "star-outline"} size={22} color={ids.includes(item.id) ? theme.pitch : theme.c.subtext} />
        </Pressable>}
        <TeamAlert compact team={item} onChange={setAlerts} />
      </View>} />
  </View>;
}
