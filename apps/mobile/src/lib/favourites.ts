import { NativeModules } from "react-native";

export const favourites = NativeModules.BancadaFavourites as {
  favourites(): Promise<number[]>;
  setFavourite(team: number, enabled: boolean): Promise<number[]>;
  reminders(enabled: boolean): Promise<boolean>;
  reminderStatus(): Promise<boolean>;
  refreshPush(): void;
} | undefined;

export async function refreshReminders() {
  favourites?.refreshPush();
}
