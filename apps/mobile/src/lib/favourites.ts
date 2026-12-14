import { NativeModules } from "react-native";

export const favourites = NativeModules.BancadaFavourites as {
  setLanguage(code: string): void;
  alertTeams(): Promise<number[]>;
  selectAlertTeam(id: number, enabled: boolean): Promise<number[]>;
  favourites(): Promise<number[]>;
  setFavourite(team: number, enabled: boolean): Promise<number[]>;
  reminders(enabled: boolean): Promise<boolean>;
  reminderStatus(): Promise<boolean>;
  testPush(): Promise<boolean>;
  refreshPush(): void;
} | undefined;

export async function refreshReminders() {
  favourites?.refreshPush();
}
