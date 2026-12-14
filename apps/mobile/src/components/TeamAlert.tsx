import { useDict } from "@/lib/i18n";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { TeamRef } from "@bancada/core";
import { favourites } from "@/lib/favourites";
import { useTheme } from "@/lib/theme";

export function TeamAlert({team, compact = false, onChange}: { team: TeamRef; compact?: boolean; onChange?: (ids: number[]) => void }) {
  const dict = useDict();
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
        Alert.alert(dict.t("notifications"), dict.t("permission"), [
          { text: dict.t("cancel"), style: "cancel" }, { text: dict.t("settings"), onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      const ids = await favourites.selectAlertTeam(team.id, !enabled);
      onChange?.(ids);
      setEnabled(ids.includes(team.id));
    } catch { Alert.alert(dict.t("connection"), dict.t("retry")); }
    finally { setBusy(false); }
  }
  return <Pressable accessibilityRole="switch" accessibilityLabel={dict.t("alerts")+" · " + team.shortName}
    accessibilityState={{checked:enabled,disabled:busy}} disabled={busy} onPress={toggle}
    style={{ minHeight:44, minWidth:44, flexDirection:"row", gap:8, justifyContent:"center", alignItems:"center",
      backgroundColor:enabled ? theme.pitch : theme.c.chip, borderRadius:14, paddingHorizontal:10 }}>
    {busy ? <ActivityIndicator color={enabled ? theme.c.bg : theme.pitch} /> :
      <Ionicons name={enabled ? "notifications" : "notifications-outline"} size={20} color={enabled ? theme.c.bg : theme.pitch} />}
    {!compact && <Text numberOfLines={1} style={{flexShrink:1,color:enabled ? theme.c.bg : theme.c.text,fontWeight:"700"}}>{team.shortName}</Text>}
  </Pressable>;
}
