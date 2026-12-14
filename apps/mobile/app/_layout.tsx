import { refreshCovers } from "@/lib/covers";
import { useEffect } from "react";
import { AppState } from "react-native";
import { refreshReminders } from "@/lib/favourites";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useTheme } from "@/lib/theme";

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function RootLayout() {
  useEffect(() => {
    const refresh = () => { void refreshCovers(); refreshReminders().catch(() => {}); };
    refresh();
    const listener = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => listener.remove();
  }, []);
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          gestureEnabled: true,
          headerBackButtonDisplayMode: "minimal",
          headerStyle: { backgroundColor: theme.c.bg },
          headerTintColor: theme.c.text,
          headerTitleStyle: { fontWeight: "800" },
          contentStyle: { backgroundColor: theme.c.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="jogo/[id]" options={{ title: "" }} />
        <Stack.Screen name="clube/[slug]" options={{ title: "" }} />
      </Stack>
    </>
  );
}
