import { useCallback, useState } from "react";
import { Alert, Pressable, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import type { TeamRef } from "@bancada/core";
import { favourites } from "@/lib/favourites";
import { useTheme } from "@/lib/theme";

export function TeamAlert({team}: {team: TeamRef}) {
  const theme = useTheme();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    favourites?.alertTeams().then(ids => { if (active) setEnabled(ids.includes(team.id)); });
    return () => { active = false; };
  }, [team.id]));
  if (!favourites) return null;
  async function toggle() {
    if (!favourites || busy) return;
    setBusy(true);
    try {
      if (!enabled && !(await favourites.reminders(true))) {
        Alert.alert("Notificações", "Permite as notificações da Bancada nas Definições do iPhone.");
        return;
      }
      const ids = await favourites.selectAlertTeam(team.id, !enabled);
      setEnabled(ids.includes(team.id));
    } catch { Alert.alert("Notificações", "Não foi possível guardar. Tenta novamente."); }
    finally { setBusy(false); }
  }
  return <Pressable accessibilityRole="switch" accessibilityState={{checked:enabled,disabled:busy}} disabled={busy}
    onPress={toggle} style={{minHeight:44,justifyContent:"center",paddingHorizontal:12}}>
    <Text style={{color:theme.pitch,fontWeight:"700"}}>{enabled ? "✓ Alertas ativos" : "+ Ativar alertas"} · {team.shortName}</Text>
  </Pressable>;
}
