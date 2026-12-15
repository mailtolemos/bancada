import { useColorScheme } from "react-native";

export const ink = "#091B3B";
export const cream = "#FCEED6";
export const red = "#BE201B";
const day = {
  bg: "#FBF3E5", card: "#FFFCF6", text: ink, subtext: "#535C6C",
  border: "#E6D9C6", chip: "#F1E5D2",
};
const night = {
  bg: "#07142C", card: "#102342", text: "#FFF4E1", subtext: "#C2C5CE",
  border: "#283B56", chip: "#203655",
};
export function useTheme() {
  const dark = useColorScheme() === "dark";
  return { dark, c: dark ? night : day, pitch: dark ? "#FF887A" : red, live: dark ? "#FF9987" : "#AD1614" };
}
export type Theme = ReturnType<typeof useTheme>;
