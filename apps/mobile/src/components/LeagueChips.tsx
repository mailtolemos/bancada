import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { getLeague, leaguesByRegion } from "@bancada/core";
import { Ionicons } from "@expo/vector-icons";
import type { Theme } from "@/lib/theme";
import { useDict } from "@/lib/i18n";

export function LeagueChips({current,onChange,theme,all=false}:{
  current:string;onChange:(id:string)=>void;theme:Theme;all?:boolean;
}){
  const [open,setOpen]=useState(false);
  const dict=useDict();
  const tr=(pt:string,en:string,fr:string)=>dict.language==="pt"?pt:dict.language==="fr"?fr:en;
  const title=tr("Competições","Competitions","Compétitions");
  const every=tr("Todas as competições","All competitions","Toutes les compétitions");
  const names={portugal:"Portugal",uefa:tr("Provas UEFA","UEFA competitions","Compétitions UEFA"),
    europa:tr("Ligas europeias","European leagues","Championnats européens"),
    americas:tr("Américas","Americas","Amériques"),mundo:tr("Resto do mundo","Rest of the world","Reste du monde")};
  function row(id:string,label:string){
    return <Pressable key={id} accessibilityRole="button" accessibilityState={{selected:id===current}}
      onPress={()=>{onChange(id);setOpen(false)}}
      style={{flexDirection:"row",alignItems:"center",paddingHorizontal:16,minHeight:49,backgroundColor:id===current?theme.c.chip:theme.c.card,borderBottomWidth:0.5,borderColor:theme.c.border}}>
      <Text style={{flex:1,fontSize:16,fontWeight:"600",color:id===current?theme.pitch:theme.c.text}}>{label}</Text>
      {id===current && <Ionicons name="checkmark-circle" size={20} color={theme.pitch}/>}
    </Pressable>
  }
  return <View style={{flexGrow:1,flexShrink:1}}>
    <Pressable onPress={()=>setOpen(true)} accessibilityRole="button" style={{borderRadius:14,flexDirection:"row",alignItems:"center",gap:9,paddingHorizontal:12,minHeight:46,backgroundColor:theme.c.card}}>
      <Ionicons name="trophy-outline" color={theme.pitch} size={19}/>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{flex:1,color:theme.c.text,fontWeight:"700"}}>{getLeague(current)?.name??every}</Text>
      <Ionicons name="chevron-down" size={16} color={theme.pitch}/>
    </Pressable>
    <Modal visible={open} presentationStyle="pageSheet" animationType="slide" onRequestClose={()=>setOpen(false)}>
      <View style={{flex:1,backgroundColor:theme.c.bg,padding:16}}>
        <View style={{flexDirection:"row",alignItems:"center",paddingVertical:8}}>
          <Text style={{fontWeight:"900",fontSize:24,color:theme.c.text,flex:1}}>{title}</Text>
          <Pressable accessibilityLabel={tr("Fechar","Close","Fermer")} onPress={()=>setOpen(false)} style={{padding:10}}><Ionicons name="close-circle" size={26} color={theme.c.subtext}/></Pressable>
        </View>
        <ScrollView contentContainerStyle={{paddingBottom:42}}>
          {all&&row("",every)}
          {leaguesByRegion().map(g=><View key={g.region}>
            <Text style={{marginTop:20,marginBottom:8,color:theme.pitch,fontSize:13,fontWeight:"800",letterSpacing:1,textTransform:"uppercase"}}>{names[g.region]}</Text>
            <View style={{borderRadius:16,overflow:"hidden"}}>{g.leagues.map(l=>row(l.id,l.name))}</View>
          </View>)}
        </ScrollView>
      </View>
    </Modal>
  </View>
}
