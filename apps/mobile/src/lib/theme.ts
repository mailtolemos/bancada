import { useColorScheme } from "react-native";

export const palette = {
  pitch: "#249157",
  pitchLight: "#57b389",
  live: "#dc2626",
  light: {
    bg: "#f2f5f3",
    card: "#ffffff",
    text: "#10241c",
    subtext: "#737373",
    border: "#e5e5e5",
    chip: "#e7e5e4",
  },
  dark: {
    bg: "#0b1511",
    card: "#14231c",
    text: "#fafafa",
    subtext: "#a3a3a3",
    border: "#262626",
    chip: "#262626",
  },
};

export function useTheme() {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  return { dark, c: dark ? palette.dark : palette.light, pitch: dark ? "#78ddaa" : "#12663f", live: dark ? "#ff8c84" : "#ae2929" };
}

export type Theme = ReturnType<typeof useTheme>;
