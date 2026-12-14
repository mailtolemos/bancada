import { useSyncExternalStore } from "react";
import { Platform, Settings } from "react-native";
import { getLocales } from "expo-localization";
import { getDictionary } from "@bancada/core";
import { favourites } from "./favourites";

export const languages = ["pt", "en", "fr"] as const;
type Language = typeof languages[number];
const formats = { pt: "pt-PT", en: "en-GB", fr: "fr-FR" };
const saved = Platform.OS === "ios" ? Settings.get("bancadaLanguage") : undefined;
const device = getLocales()[0]?.languageCode;
let current: Language = languages.find(code => code === saved)
  ?? languages.find(code => code === device) ?? "en";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setLanguage(code: Language) {
  current = code;
  if (Platform.OS === "ios") Settings.set({ bancadaLanguage: code });
  favourites?.setLanguage(code);
  listeners.forEach(listener => listener());
}
export function useDict() {
  const language = useSyncExternalStore(subscribe, () => current);
  const position = languages.indexOf(language);
  return {
    ...getDictionary(language), language, locale: formats[language],
    t: (key: keyof typeof labels) => labels[key][position],
  };
}

const labels = {
  papers: ["Jornais","Newspapers","Journaux"],
  portugal: ["Portugal","Portugal","Portugal"],
  spain: ["Espanha","Spain","Espagne"],
  uk: ["Reino Unido","UK","Royaume-Uni"],
  italy: ["Itália","Italy","Italie"],
  france: ["França","France","France"],
  germany: ["Alemanha","Germany","Allemagne"],
  reload: ["Atualizar capa","Refresh front page","Actualiser la une"],
  openCover: ["Abrir capa na fonte","Open front page at source","Voir la une à la source"],
  back: ["Voltar","Back","Retour"],
  manage: ["Gerir alertas","Manage alerts","Gérer les alertes"],
  choose: ["Escolher clubes e alertas","Choose clubs and alerts","Choisir mes clubs et alertes"],
  all: ["Todas","All","Toutes"],
  awarded: ["Atribuído","Awarded","Sur tapis vert"],
  commentary: ["Minuto a minuto","Live commentary","Fil du match"],
  favourite: ["Favorito","Favourite","Favori"],
  add: ["Adicionar aos favoritos","Add to favourites","Ajouter aux favoris"],
  scorersEmpty: ["Sem marcadores disponíveis.","No scorers available.","Aucun buteur disponible."],
  standingsEmpty: ["Sem classificação disponível.","Standings unavailable.","Classement indisponible."],
  alerts: ["Alertas","Alerts","Alertes"],
  notifications: ["Notificações","Notifications","Notifications"],
  permission: ["Permite as notificações da Bancada no iPhone.","Allow Bancada notifications on your iPhone.","Autorisez les notifications de Bancada sur votre iPhone."],
  cancel: ["Cancelar","Cancel","Annuler"],
  settings: ["Definições","Settings","Réglages"],
  connection: ["Falha na ligação","Connection failed","Échec de la connexion"],
  retry: ["Não foi possível confirmar os alertas. Tenta novamente.","Couldn’t confirm alerts. Try again.","Impossible de confirmer les alertes. Réessayez."],
  select: ["Escolhe um clube","Choose a club","Choisissez un club"],
  bell: ["Toca no sino junto ao nome do clube para receber alertas.","Tap the bell beside a club to get alerts.","Touchez la cloche à côté du club pour recevoir les alertes."],
  disabled: ["Notificações desativadas","Notifications off","Notifications désactivées"],
  accepted: ["Teste aceite pela Apple","Test accepted by Apple","Test accepté par Apple"],
  check: ["Se o aviso não aparecer, verifica os modos de concentração e as notificações da Bancada.","If the alert doesn’t appear, check Focus and Bancada’s notification settings.","Si l’alerte ne s’affiche pas, vérifiez le mode Concentration et les notifications de Bancada."],
  failed: ["Teste falhou","Test failed","Échec du test"],
  wait: ["Verifica a ligação e tenta novamente daqui a um minuto.","Check your connection and try again in a minute.","Vérifiez votre connexion et réessayez dans une minute."],
  hint: ["A estrela dá prioridade ao clube e adiciona-o ao widget. O sino ativa os alertas de jogo.","Star a club to prioritise it and add it to the Favourites widget. Tap the bell for match alerts.","L’étoile donne la priorité au club et l’ajoute au widget Favoris. La cloche active les alertes de match."],
  confirmed: ["Registo confirmado","Registration confirmed","Inscription confirmée"],
  pending: ["Registo por confirmar","Registration pending","Inscription en attente"],
  club: ["clube","club","club"],
  clubs: ["clubes","clubs","clubs"],
  everyone: ["Ver todos","Show all","Tout voir"],
  following: ["A seguir","Following","Clubs suivis"],
  test: ["Testar alertas","Test alerts","Tester les alertes"],
  search: ["Procurar clube","Search clubs","Rechercher un club"],
  empty: ["Sem clubes para mostrar.","No clubs to show.","Aucun club à afficher."],
  now: ["Agora","Now","À l’instant"],
  forum: ["Fórum","Forum","Forum"],
} as const;
