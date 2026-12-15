/**
 * Detetor de golos: compara o snapshot atual dos jogos com o anterior (KV)
 * e emite eventos (apito inicial, golo, final) para os subscritores push.
 *
 * É disparado de duas formas complementares:
 *  1. Oportunisticamente pelo tráfego (/api/matches, que a própria UI polla
 *     a cada 30s durante jogos) — com throttle distribuído de 45s.
 *  2. Por um cron externo (/api/cron/goal-watch) como rede de segurança
 *     para quando não há ninguém com o site aberto.
 */
import { activeLeagues, clubMetaForTeamName, LIVE_STATUSES, type Match } from "@bancada/core";
import { kvGet, kvLock, kvSet } from "./kv";
import { pushConfigured, sendToClub, type PushPayload } from "./push";
import { appleConfigured, sendApple, sendWidgetUpdates } from "./applePush";
import { getMatchDetail, getMatches } from "./data";

interface Snapshot {
  [matchId: string]: {
    h: number | null;
    a: number | null;
    status: string;
    /** já enviámos o alerta de pré-jogo ("começa daqui a pouco") */
    p?: 1;
  };
}

export interface GoalEvent {
  kind: "prematch" | "kickoff" | "goal" | "halftime" | "resume" | "red" | "fulltime";
  match: Match;
  /** para golos: qual equipa marcou ("home" | "away") */
  ordinal?: number;
  own?:boolean;
  card?: string;
  label?: string;
  scorer?: "home" | "away";
}

/** Janela do alerta de pré-jogo: até 40 min antes do apito inicial. */
const PREMATCH_MS = 40 * 60 * 1000;

/** Puro e testável: diferenças entre snapshot anterior e jogos atuais. */
export function changedScores(prev:Snapshot, matches:Match[]) {
  return matches.filter(m=>{
    const before=prev[m.id];
    const live=LIVE_STATUSES.includes(m.status);
    if (!before) return live;
    if (!live && m.status!=="FINISHED" && !LIVE_STATUSES.includes(before.status as Match["status"])) return false;
    return before.status!==m.status || before.h!==m.score.home || before.a!==m.score.away;
  });
}

export function detectEvents(prev: Snapshot, matches: Match[], now = Date.now()): GoalEvent[] {
  const events: GoalEvent[] = [];
  for (const m of matches) {
    const before = prev[String(m.id)];
    const live = LIVE_STATUSES.includes(m.status);

    // Pré-jogo: avisa uma única vez quando falta pouco para começar.
    if ((m.status === "TIMED" || m.status === "SCHEDULED") && !before?.p) {
      const delta = new Date(m.utcDate).getTime() - now;
      if (delta > 0 && delta <= PREMATCH_MS) events.push({ kind: "prematch", match: m });
    }

    if (!before) {
      // Primeira observação: só notifica se acabou de começar.
      if (m.status === "IN_PLAY" && m.minute != null && m.minute <= 5) events.push({ kind: "kickoff", match: m });
      continue;
    }
    if (!LIVE_STATUSES.includes(before.status as Match["status"]) && live) {
      events.push({ kind: "kickoff", match: m });
    }
    if (before.status === "IN_PLAY" && m.status === "PAUSED") events.push({ kind: "halftime", match: m });
    if (before.status === "PAUSED" && m.status === "IN_PLAY") events.push({ kind: "resume", match: m });
    if (m.score.home != null && (live || LIVE_STATUSES.includes(before.status as Match["status"])) && m.score.home > (before.h ?? 0)) {
      for(let ordinal=(before.h??0)+1;ordinal<=m.score.home;ordinal++)
        events.push({kind:"goal",match:m,scorer:"home",ordinal});
    }
    if (m.score.away != null && (live || LIVE_STATUSES.includes(before.status as Match["status"])) && m.score.away > (before.a ?? 0)) {
      for(let ordinal=(before.a??0)+1;ordinal<=m.score.away;ordinal++)
        events.push({kind:"goal",match:m,scorer:"away",ordinal});
    }
    if (before.status !== "FINISHED" && m.status === "FINISHED" && LIVE_STATUSES.includes(before.status as Match["status"])) {
      events.push({ kind: "fulltime", match: m });
    }
  }
  return events;
}

function toSnapshot(matches: Match[], prev: Snapshot = {}, events: GoalEvent[] = []): Snapshot {
  const notified = new Set(events.filter((e) => e.kind === "prematch").map((e) => e.match.id));
  const snap: Snapshot = Object.fromEntries(Object.entries(prev).filter(([, m]) =>
    LIVE_STATUSES.includes(m.status as Match["status"]) || m.p
  ));
  for (const m of matches) {
    const key = String(m.id);
    snap[key] = { h: m.score.home, a: m.score.away, status: m.status };
    // Mantém a marca de pré-jogo já enviado (ou acabado de enviar).
    if (prev[key]?.p || notified.has(m.id)) snap[key].p = 1;
  }
  return snap;
}

function payloadFor(event: GoalEvent, language = "pt"): PushPayload {
  const tr = (pt: string, en: string, fr: string) => language === "fr" ? fr : language === "en" ? en : pt;
  const m = event.match;
  const score = m.score.home != null ? `${m.score.home}–${m.score.away}` : "";
  const url = `/${language}/jogo/${m.id}`;
  if (event.kind === "prematch") {
    const hora = new Date(m.utcDate).toLocaleTimeString(tr("pt-PT","en-GB","fr-FR"), {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Lisbon",
    });
    return {
      title: `${tr("Daqui a pouco", "Coming up", "À suivre")}: ${m.home.shortName} vs ${m.away.shortName}`,
      body: `${tr("Começa às", "Kick-off at", "Coup d’envoi à")} ${hora} ${tr("(Lisboa)", "(Lisbon)", "(Lisbonne)")}${m.venue ? ` · ${m.venue}` : ""}`,
      url,
      tag: `pre-${m.id}`,
    };
  }
  if (event.kind === "kickoff") {
    return {
      title: `${tr("Começou", "Kick-off", "Coup d’envoi")}: ${m.home.shortName} vs ${m.away.shortName}`,
      body: m.venue ?? tr("Apito inicial", "Match started", "Début du match"),
      url,
      tag: `kickoff-${m.id}`,
    };
  }
  if (event.kind === "halftime" || event.kind === "resume" || event.kind === "red") {
    const title = event.kind === "red" ? tr("Cartão vermelho", "Red card", "Carton rouge")
      : event.kind === "resume" ? tr("Recomeçou o jogo", "Second half", "Reprise") : tr("Intervalo", "Half-time", "Mi-temps");
    return { title: event.label ? title + " · " + event.label : title,
      body: m.home.shortName + " " + score + " " + m.away.shortName, url, tag: [event.kind,m.id,event.card].filter(Boolean).join("-") };
  }
  if (event.kind === "fulltime") {
    return {
      title: `${tr("Final","Full-time","Fin du match")}: ${m.home.shortName} ${score} ${m.away.shortName}`,
      body: tr("Resultado final","Final score","Score final"),
      url,
      tag: `ft-${m.id}`,
    };
  }
  const club=m[event.scorer??"home"];
  const scorer=club.shortName;
  const by=event.label ? " · "+event.label+(event.own?tr(" (AG)"," (OG)"," (CSC)"):"") : "";
  return {
    title: tr(`GOLO do ${scorer}!`, `GOAL for ${scorer}!`, `BUT pour ${scorer} !`)+by,
    image:club.crest,
    body: `${m.home.shortName} ${score} ${m.away.shortName}${m.minute != null ? ` · ${m.minute}'` : ""}`,
    url,
    tag: `goal-${m.id}-${event.scorer}-${event.ordinal}-${m.score.home}-${m.score.away}`,
  };
}

const SNAP_KEY = "goalwatch:snapshot:v2";
const LOCK_KEY = "goalwatch:lock";

/**
 * Executa um ciclo de deteção em TODAS as competições ativas.
 * `force` ignora o throttle (usado pelo cron).
 */
export async function runGoalWatch(force = false): Promise<{ events: number; sent: number }> {
  if (!pushConfigured() && !appleConfigured()) return { events: 0, sent: 0 };
  // Throttle curto: golos devem chegar depressa, mas sem martelar as fontes.
  if (!(await kvLock(LOCK_KEY, force ? 45 : 30))) return { events: 0, sent: 0 };

  const lists = await Promise.all(
    activeLeagues().map((l) => getMatches(l.id,true).catch(() => [] as Match[]))
  );
  const matches = lists.flat();
  if (!matches.length) return { events: 0, sent: 0 };

  const prevRaw = await kvGet(SNAP_KEY);
  const prev: Snapshot = prevRaw ? (JSON.parse(prevRaw) as Snapshot) : {};
  const events = detectEvents(prev, matches);
  console.info("Match watch fixtures", matches.length, "live", matches.filter(m => LIVE_STATUSES.includes(m.status)).length);

  const watched = matches.filter(m => LIVE_STATUSES.includes(m.status) || (m.status === "FINISHED" && prev[String(m.id)]?.status !== "FINISHED" && prev[String(m.id)]));
  await Promise.all(watched.map(async match => {
    const detail = await getMatchDetail(match.id, match.leagueId).catch(() => null);
    if (!detail) return;
    for (const goal of events.filter(e=>e.match.id===match.id && e.kind==="goal")) {
      const side=goal.scorer!;
      const goals=detail.events.filter(e=>["GOAL","PENALTY_GOAL","OWN_GOAL"].includes(e.type) && e.teamId===match[side].id)
        .sort((a,b)=>a.minute-b.minute || (a.extraMinute??0)-(b.extraMinute??0));
      const hit=goals[(goal.ordinal??1)-1];
      if(goals.length===match.score[side] && hit?.player) {
        goal.label=hit.player;
        goal.own=hit.type==="OWN_GOAL";
      }
    }
    const key = "goalwatch:cards:" + match.id;
    const prior = await kvGet(key);
    const seen = new Set<string>(prior ? JSON.parse(prior) : []);
    for (const e of detail.events.filter(e => e.type === "RED")) {
      const card = [e.teamId, e.minute, e.extraMinute, e.player].join("-");
      if (!seen.has(card) && (prior || ["TIMED","SCHEDULED"].includes(prev[String(match.id)]?.status))) {
        events.push({ kind: "red", match, card, label: [e.player, e.minute + "′"].filter(Boolean).join(" · ") });
      }
      seen.add(card);
    }
    await kvSet(key, JSON.stringify([...seen]), 86400);
  }));
  // Guarda o snapshot novo antes de enviar (evita duplicados em corridas).
  await kvSet(SNAP_KEY, JSON.stringify(toSnapshot(matches, prev, events)), 24 * 3600);

  const changed=changedScores(prev,matches);
  const widgets=(changed.length || matches.some(m=>LIVE_STATUSES.includes(m.status))) && appleConfigured() ? (async()=>{
    // Make the triggering scores visible to other server instances before APNs delivery.
    await kvSet("widget:results",JSON.stringify(matches.filter(m=>LIVE_STATUSES.includes(m.status) || m.status==="FINISHED")
      .map(({id,status,minute,score})=>({id,status,minute,score}))),120);
    const clubs=new Set(changed.flatMap(m=>[m.home.id,m.away.id]));
    await sendWidgetUpdates([...clubs]);
  })().catch(()=>console.warn("Widget refresh failed")) : undefined;
  let sent = 0;
  for (const event of events) {
    const payload = payloadFor(event);
    const homeSlug = clubMetaForTeamName(event.match.home.name).slug;
    const awaySlug = clubMetaForTeamName(event.match.away.name).slug;
    const results = await Promise.allSettled([
      sendApple([event.match.home.id, event.match.away.id], language => payloadFor(event, language)),
      sendToClub(homeSlug, payload),
      sendToClub(awaySlug, payload),
    ]);
    sent += results.reduce((sum, result) => sum + (result.status === "fulfilled" ? result.value : 0), 0);
  }
  await widgets;
  return { events: events.length, sent };
}

/** Dispara em background (não bloqueia a resposta que o acionou). */
export function triggerGoalWatch(): void {
  runGoalWatch().catch(() => {});
}
