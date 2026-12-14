import { ActionSheetIOS, Pressable, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LOCALE_LABELS } from "@bancada/core";
import { languages, setLanguage, useDict } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

export function LanguageButton() {
  const dict = useDict();
  const theme = useTheme();
  function open() {
    const options = languages.map(code => (code === dict.language ? "✓  " : "") + LOCALE_LABELS[code]);
    ActionSheetIOS.showActionSheetWithOptions({
      title: dict.common.language, options: [...options, dict.t("cancel")],
      cancelButtonIndex: options.length,
    }, index => {
      const language = languages[index];
      if (language) setLanguage(language);
    });
  }
  return <Pressable onPress={open} accessibilityRole="button"
    accessibilityLabel={dict.common.language + ", " + LOCALE_LABELS[dict.language]}
    style={{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:14,minHeight:44}}>
    <Ionicons name="globe-outline" size={17} color={theme.pitch}/>
    <Text style={{fontWeight:"800",fontSize:13,color:theme.pitch}}>{dict.language.toUpperCase()}</Text>
  </Pressable>;
}
