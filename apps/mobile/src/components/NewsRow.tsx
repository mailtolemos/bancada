import { useDict } from "@/lib/i18n";
import { Image, Linking, Pressable, Text, View } from "react-native";
import type { NewsItem } from "@bancada/core";
import type { Theme } from "@/lib/theme";
import { Card } from "./ui";

export function NewsRow({ item, theme, featured = false }: { featured?: boolean; item: NewsItem; theme: Theme }) {
  const dict = useDict();
  const minutes = Math.floor((Date.now() - Date.parse(item.publishedAt)) / 60000);
  const unit = minutes < 60 ? "minute" : minutes < 1440 ? "hour" : "day";
  const amount = Math.floor(minutes / (unit === "minute" ? 1 : unit === "hour" ? 60 : 1440));
  const suffix = unit === "minute" ? "min" : unit === "hour" ? "h" : dict.language === "fr" ? "j" : "d";
  const elapsed = amount + " " + suffix;
  const ago = !(amount > 0) ? dict.t("now") : dict.language === "pt" ? "há " + elapsed
    : dict.language === "fr" ? "il y a " + elapsed : elapsed + " ago";
  const accent =
    item.kind === "rumor" ? "#f97316" : item.kind === "social" ? "#8b5cf6" : theme.pitch;
  return (
    <Pressable onPress={() => item.link !== "#" && Linking.openURL(item.link)}>
      <Card theme={theme} style={{ padding: featured ? 16 : 12, marginBottom: 12 }}>
        {item.image ? <Image accessibilityIgnoresInvertColors source={{ uri: item.image }} resizeMode="cover"
          style={{ width: "100%", aspectRatio: featured ? 1.8 : 3.2, borderRadius: 10, marginBottom: 12 }} /> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <Text style={{ color: accent, fontWeight: "800", fontSize: 11 }}>{item.source}</Text>
          <Text style={{ color: theme.c.subtext, fontSize: 11 }}>{ago}</Text>
        </View>
        <Text style={{ color: theme.c.text, fontWeight: "800", fontSize: featured ? 26 : 18, lineHeight: featured ? 31 : 24, letterSpacing: -0.4 }}>
          {item.title}
        </Text>
        {item.snippet ? (
          <Text
            style={{ color: theme.c.subtext, fontSize: 14, lineHeight: 20, marginTop: 6 }}
            numberOfLines={2}
          >
            {item.snippet}
          </Text>
        ) : null}
      </Card>
    </Pressable>
  );
}
