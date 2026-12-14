import { useColorScheme } from "react-native";

export const ink = "#10152D";
export const lime = "#D2FC68";
const day = {
  bg: "#F1F3F9", card: "#FFFFFF", text: ink, subtext: "#586079",
  border: "#DCE1EE", chip: "#E3E7F3",
};
const night = {
  bg: "#0A0D1C", card: "#161C33", text: "#F5F6FF", subtext: "#AEB8D1",
  border: "#29324E", chip: "#222B47",
};
export function useTheme() {
  const dark = useColorScheme() === "dark";
  return { dark, c: dark ? night : day, pitch: dark ? lime : "#493CC5", live: dark ? "#FF91A9" : "#BC1645" };
}
export type Theme = ReturnType<typeof useTheme>;
