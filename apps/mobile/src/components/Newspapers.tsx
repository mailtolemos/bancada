import { useCallback, useState } from "react";
import { ActivityIndicator, AppState, Linking, Platform, Pressable, ScrollView, Text, View, requireNativeComponent, type NativeSyntheticEvent, type ViewProps } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDict } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

const editions = [
  { country: "portugal", papers: [["A Bola","a-bola"],["Record","record-pt"],["O Jogo","o-jogo"]] },
  { country: "spain", papers: [["Marca","marca"],["AS","as"],["Mundo Deportivo","mundo-deportivo"],["Sport","sport-es"]] },
  { country: "uk", papers: [["Morning Star Sport","morning-star-sport"],["The Herald Sport","the-herald-sport-scotland"]] },
  { country: "italy", papers: [["La Gazzetta dello Sport","la-gazzetta-dello-sport"],["Corriere dello Sport","corriere-dello-sport"],["Tuttosport","tuttosport"]] },
  { country: "france", papers: [["L’Équipe","l-equipe"],["Le Figaro Sport","le-figaro-sport"]] },
  { country: "germany", papers: [["Bild","bild"],["Kicker","kicker"],["Sport Bild","sport-bild"]] },
] as const;

type LoadState = "loading" | "ready" | "failed";
const Reader = Platform.OS === "ios" ? requireNativeComponent<ViewProps & {
  publication: string;
  onLoadState: (event: NativeSyntheticEvent<{ state: LoadState }>) => void;
}>("BancadaPress") : null;

function editionWindow() {
  const now = new Date();
  // Check again during the morning as different papers reach the newsstand.
  return now.toDateString() + "-" + Math.min(12, now.getHours());
}

export function Newspapers() {
  const dict = useDict();
  const theme = useTheme();
  const [country, setCountry] = useState(0);
  const [paper, setPaper] = useState(0);
  const [revision, setRevision] = useState(0);
  const [period, setPeriod] = useState(editionWindow);
  const [state, setState] = useState<LoadState>("loading");
  const selection = editions[country];
  const [name, slug] = selection.papers[paper];
  useFocusEffect(useCallback(() => {
    const refresh = () => {
      if (AppState.currentState === "active" && editionWindow() !== period) {
        setState("loading");
        setPeriod(editionWindow());
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    const listener = AppState.addEventListener("change", refresh);
    return () => { clearInterval(timer); listener.remove(); };
  }, [period]));
  function strip(labels: readonly string[], active: number, choose: (index: number) => void, key: string) {
    return <ScrollView key={key} horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}}
      contentContainerStyle={{paddingHorizontal:16,gap:16}}>
      {labels.map((label,i) => <Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:active===i}}
        onPress={() => { if (i !== active) { setState("loading"); choose(i); } }}
        style={{minHeight:44,justifyContent:"center",borderBottomColor:active===i ? theme.pitch : "transparent",borderBottomWidth:2}}>
        <Text style={{fontWeight:active===i ? "800" : "500",color:active===i ? theme.pitch : theme.c.subtext,fontSize:14}}>{label}</Text>
      </Pressable>)}
    </ScrollView>;
  }
  return <View style={{flex:1}}>
    {strip(editions.map(e => dict.t(e.country)),country,i => { setPaper(0); setCountry(i); },"countries")}
    {strip(selection.papers.map(p => p[0]),paper,setPaper,selection.country)}
    <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:16}}>
      <Pressable accessibilityRole="link" style={{flex:1,minHeight:44,justifyContent:"center"}}
        onPress={() => Linking.openURL("https://www.frontpages.com/"+slug+"/")}>
        <Text numberOfLines={1} style={{fontSize:12,color:theme.c.subtext}}>{name} · FrontPages.com ↗</Text>
      </Pressable>
      {Reader && state === "loading" && <ActivityIndicator color={theme.pitch}/>}
      <Pressable accessibilityLabel={dict.t("reload")} style={{padding:11}}
        onPress={() => { setState("loading"); setRevision(n => n+1); }}>
        <Ionicons name="refresh" size={20} color={theme.pitch}/>
      </Pressable>
    </View>
    {Reader && state !== "failed" ?
      <Reader key={[slug,period,revision].join(":")} publication={slug} style={{flex:1}}
        onLoadState={event => setState(event.nativeEvent.state)} /> :
      <Text style={{padding:24,textAlign:"center",color:theme.pitch}} onPress={() => Linking.openURL("https://www.frontpages.com/"+slug+"/")}>{dict.t("openCover")} ↗</Text>}
  </View>;
}
