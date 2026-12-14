import { LanguageButton } from "@/components/LanguageButton";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { useDict } from "@/lib/i18n";

function LogoTitle() {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline" }}>
      <Text style={{ fontSize: 25, letterSpacing: -1.2, fontWeight: "900", color: theme.c.text }}>bancada</Text>
      <Text style={{ fontSize: 25, letterSpacing: -1.2, fontWeight: "900", color: theme.pitch }}>.</Text>
    </View>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  const dict = useDict();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={({ route, navigation }) => ({
        headerRight: () => <LanguageButton />,
        headerLeft: route.name === "index" ? undefined : () => (
          <Pressable accessibilityRole="button" accessibilityLabel={dict.t("back")} style={{ width: 48, height: 44, alignItems: "center", justifyContent: "center" }}
            onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("index")}>
            <Ionicons name="chevron-back" size={25} color={theme.c.text} />
          </Pressable>
        ),
        headerStyle: { backgroundColor: theme.c.bg },
        headerShadowVisible: false,
        headerTitle: route.name === "index" ? () => <LogoTitle /> : undefined,
        headerTitleStyle: { fontWeight: "800", fontSize: 22 },
        headerTitleAlign: "center",
        headerTintColor: theme.c.text,
        tabBarLabelStyle: { fontWeight: "700" },
        tabBarHideOnKeyboard: true,
        tabBarStyle: { backgroundColor: theme.c.card, borderTopColor: theme.c.border },
        tabBarActiveTintColor: theme.pitch,
        tabBarInactiveTintColor: theme.c.subtext,
        sceneStyle: { backgroundColor: theme.c.bg },
      })}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: dict.common.today,
          tabBarIcon: ({ color, size }) => <Ionicons name="today" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="jogos"
        options={{
          title: dict.nav.matches,
          tabBarIcon: ({ color, size }) => <Ionicons name="football" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="classificacao"
        options={{
          title: dict.nav.standings,
          tabBarIcon: ({ color, size }) => <Ionicons name="podium" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="clubes"
        options={{
          title: dict.nav.clubs,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="star" size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="noticias"
        options={{
          title: dict.nav.news,
          tabBarIcon: ({ color, size }) => <Ionicons name="newspaper" size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
