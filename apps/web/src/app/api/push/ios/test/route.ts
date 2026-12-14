import { createHash } from "node:crypto";
import { appleConfigured, deliverApple } from "@/lib/applePush";
import { kvGet, kvConfigured, kvLock, kvSMembers } from "@/lib/kv";

export async function POST(req: Request) {
  const token = (await req.json().catch(() => null))?.token;
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return new Response(null, { status: 400 });
  if (!appleConfigured() || !kvConfigured()) return new Response(null, { status: 503 });
  if (!(await kvSMembers("ios:device:" + token)).length) return new Response(null, { status: 409 });
  const key = createHash("sha256").update(token).digest("hex");
  if (!(await kvLock("ios:test:" + key, 60))) return new Response(null, { status: 429 });
  const language = await kvGet("ios:language:" + token);
  const message = language === "en" ? "Test notification received. You’re ready for the next match!"
    : language === "fr" ? "Notification de test reçue. Tout est prêt pour le prochain match !"
    : "Teste de notificações recebido. Tudo pronto para o próximo jogo!";
  const status = await deliverApple(token, "Bancada", message);
  return new Response(null, { status: status === 200 ? 204 : 502 });
}
