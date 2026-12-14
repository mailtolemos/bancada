import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useDict } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { busy, covers, refreshCovers, subscribeCovers } from "@/lib/covers";

const countries = ["portugal","spain","uk","italy","france","germany"] as const;
const order = ["a-bola","record","o-jogo","jornal-marca","jornal-as","mundo-deportivo","gds","cds","tuttosport"];

export function Newspapers() {
  const dict=useDict();
  const theme=useTheme();
  const [country,setCountry]=useState(0);
  const [paper,setPaper]=useState("");
  const [,render]=useState(0);
  useEffect(()=>{
    const off=subscribeCovers(()=>render(n=>n+1));
    void refreshCovers();
    const timer=setInterval(()=>void refreshCovers(),60000);
    return ()=>{off();clearInterval(timer);};
  },[]);
  const list=covers().filter(x=>x.country===countries[country])
    .sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)||a.name.localeCompare(b.name,dict.locale,{numeric:true}));
  const current=list.find(c=>c.id===paper)??list[0];
  const tr=(pt:string,en:string,fr:string)=>dict.language==="pt"?pt:dict.language==="fr"?fr:en;
  const date=current?.date && current.date.includes("-") ?
    new Date(current.date+"T12:00:00").toLocaleDateString(dict.locale) :
    current?.date || (current ? tr("Guardada","Saved","Enregistrée")+" "+new Date(current.downloaded).toLocaleDateString(dict.locale) : "");

  function strip(labels:string[],active:number,choose:(index:number)=>void,key:string) {
    return <ScrollView key={key} horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0,flexShrink:0}}
      contentContainerStyle={{paddingHorizontal:16,gap:16}}>
      {labels.map((label,i)=><Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:active===i}}
        onPress={()=>choose(i)} style={{minHeight:44,justifyContent:"center",borderBottomColor:active===i?theme.pitch:"transparent",borderBottomWidth:2}}>
        <Text style={{fontWeight:active===i?"800":"500",color:active===i?theme.pitch:theme.c.subtext,fontSize:14}}>{label}</Text>
      </Pressable>)}
    </ScrollView>;
  }
  return <View style={{flex:1}}>
    {strip(countries.map(c=>dict.t(c)),country,i=>{setCountry(i);setPaper("");},"countries")}
    {list.length>0 && strip(list.map(c=>c.name),list.indexOf(current),i=>setPaper(list[i].id),countries[country])}
    <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:16,gap:8}}>
      <Text style={{flex:1,fontSize:12,color:theme.c.subtext}}>{current ? current.source+" · "+date : ""}</Text>
      {busy() && <ActivityIndicator color={theme.pitch}/>}
      <Pressable accessibilityRole="button" accessibilityLabel={dict.t("reload")} disabled={busy()}
        style={{padding:12}} onPress={()=>void refreshCovers(true)}>
        <Ionicons name="refresh" size={20} color={theme.pitch}/>
      </Pressable>
    </View>
    {current ? <ScrollView key={current.uri} style={{flex:1,marginHorizontal:12,marginBottom:8}}
      contentContainerStyle={{flex:1}} minimumZoomScale={1} maximumZoomScale={5} centerContent>
      <Image source={{uri:current.uri}} resizeMode="contain" accessibilityLabel={current.name+" · "+date}
        style={{width:"100%",height:"100%"}}/>
    </ScrollView> : <Text style={{color:theme.c.subtext,textAlign:"center",padding:24}}>
      {busy()?tr("A descarregar capas…","Downloading covers…","Téléchargement des unes…"):
        tr("Sem capas guardadas. Toca em atualizar.","No saved covers. Tap refresh.","Aucune une enregistrée. Actualisez.")}
    </Text>}
  </View>;
}
