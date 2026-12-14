import { appleConfigured } from "@/lib/applePush";
import { kvConfigured, replaceWidgetTopics } from "@/lib/kv";

export async function POST(req: Request) {
  const body = await req.json().catch(()=>null);
  if (!body || typeof body.token !== "string" || !/^(?:[0-9a-f]{2}){16,256}$/.test(body.token)
    || typeof body.today !== "boolean" || !Array.isArray(body.clubs) || body.clubs.length>200
    || !body.clubs.every((id:number)=>Number.isSafeInteger(id) && id>0)) {
    return new Response(null,{status:400});
  }
  if (!kvConfigured() || !appleConfigured()) return new Response(null,{status:503});
  await replaceWidgetTopics(body.token,body.today,body.clubs);
  return new Response(null,{status:204});
}
