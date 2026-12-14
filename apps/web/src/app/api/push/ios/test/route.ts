import { createHash } from "node:crypto";
import { appleConfigured, deliverApple } from "@/lib/applePush";
import { kvConfigured, kvLock, kvSMembers } from "@/lib/kv";

export async function POST(req: Request) {
  const token = (await req.json().catch(() => null))?.token;
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return new Response(null, { status: 400 });
  if (!appleConfigured() || !kvConfigured()) return new Response(null, { status: 503 });
  if (!(await kvSMembers("ios:device:" + token)).length) return new Response(null, { status: 409 });
  const key = createHash("sha256").update(token).digest("hex");
  if (!(await kvLock("ios:test:" + key, 60))) return new Response(null, { status: 429 });
  const status = await deliverApple(token, "Bancada", "Teste de notificações recebido. Tudo pronto para o próximo jogo!");
  return new Response(null, { status: status === 200 ? 204 : 502 });
}
