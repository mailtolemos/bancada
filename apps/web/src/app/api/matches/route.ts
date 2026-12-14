import { kvGet } from "@/lib/kv";
import type { Match } from "@bancada/core";
import { activeLeagues } from "@bancada/core";
import { after, NextRequest, NextResponse } from "next/server";
import { getLiveMatches, getMatches, getTeamMatches, isDemo } from "@/lib/data";
import { runGoalWatch } from "@/lib/goalWatch";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const league = req.nextUrl.searchParams.get("league") ?? undefined;
  const liveOnly = req.nextUrl.searchParams.get("live") === "1";
  const teamId = req.nextUrl.searchParams.get("team");
  // O próprio tráfego de polling alimenta o detetor de golos (throttle 45s).
  after(async () => { await runGoalWatch(); });
  try {
    let matches;
    if (teamId != null && Number.isFinite(Number(teamId))) {
      // Todos os jogos da equipa: liga + provas europeias (janela + época).
      const { window, fixtures } = await getTeamMatches(Number(teamId), league);
      const seen = new Set(window.map((m) => m.id));
      matches = [...window, ...fixtures.filter((m) => !seen.has(m.id))];
    } else if (league === "all") {
      matches = (await Promise.all(activeLeagues().map(l => getMatches(l.id).catch(() => [])))).flat();
    } else {
      matches = liveOnly ? await getLiveMatches(league) : await getMatches(league);
    }
    if (league==="all" && !teamId && req.nextUrl.searchParams.get("widget")==="1") {
      const latest=JSON.parse(await kvGet("widget:results") ?? "[]") as Pick<Match,"id"|"status"|"score"|"minute">[];
      const results=new Map(latest.map(item=>[item.id,item]));
      const fixtures=matches.map(m=>({...m,...results.get(m.id)}));
      return NextResponse.json({matches:fixtures,demo:isDemo()},{headers:{"Cache-Control":"no-store"}});
    }
    return NextResponse.json(
      { matches, demo: isDemo() },
      { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=10" } }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 });
  }
}
