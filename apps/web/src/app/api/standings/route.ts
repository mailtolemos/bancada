import { NextRequest, NextResponse } from "next/server";
import { getStandingsGroups, isDemo } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const league = req.nextUrl.searchParams.get("league") ?? undefined;
  try {
    const groups = await getStandingsGroups(league);
    return NextResponse.json(
      { groups, standings:groups.flatMap(g=>g.rows), demo: isDemo() },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 });
  }
}
