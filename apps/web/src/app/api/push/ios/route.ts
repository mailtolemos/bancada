import { appleConfigured } from "@/lib/applePush";
import { kvConfigured, replaceAppleClubs } from "@/lib/kv";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.token !== "string" || !/^[0-9a-f]{64}$/.test(body.token) ||
    !Array.isArray(body.clubs) || body.clubs.length > 200 ||
    !body.clubs.every((id: number) => Number.isSafeInteger(id) && id > 0)) {
    return new Response(null, { status: 400 });
  }
  if (!kvConfigured() || (!appleConfigured() && body.clubs.length)) return new Response(null, { status: 503 });
  const language = ["en", "fr"].includes(body.language) ? body.language : "pt";
  await replaceAppleClubs(body.token, body.clubs, language);
  return new Response(null, { status: 204 });
}
