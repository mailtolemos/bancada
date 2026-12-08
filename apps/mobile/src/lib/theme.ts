import { useColorScheme } from "react-native";

export const palette = {
  pitch: "#249157",
  pitchLight: "#57b389",
  live: "#dc2626",
  light: {
    bg: "#f4f3ee",
    card: "#ffffff",
    text: "#10241c",
    subtext: "#526359",
    border: "#d8ddd5",
    chip: "#e7e5e4",
  },
  dark: {
    bg: "#0b1511",
    card: "#14231c",
    text: "#fafafa",
    subtext: "#a3a3a3",
    border: "#293c33",
    chip: "#293c33",
  },
};

export function useTheme() {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  return { dark, c: dark ? palette.dark : palette.light, pitch: dark ? "#78ddaa" : "#12663f", live: dark ? "#ff8c84" : "#ae2929" };
}

export type Theme = ReturnType<typeof useTheme>;
