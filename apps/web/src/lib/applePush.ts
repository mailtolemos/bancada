import { createSign } from "node:crypto";
import { connect } from "node:http2";
import { replaceWidgetTopics, widgetRecipients, kvGet, kvSMembers, kvSRem } from "./kv";
import type { PushPayload } from "./push";

export function appleConfigured() {
  return Boolean(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_PRIVATE_KEY);
}

let cached = { token: "", until: 0 };
function bearer() {
  if (Date.now() < cached.until) return cached.token;
  const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const input = encode({ alg: "ES256", kid: process.env.APNS_KEY_ID }) + "." +
    encode({ iss: process.env.APNS_TEAM_ID, iat: Math.floor(Date.now() / 1000) });
  const signature = createSign("SHA256").update(input).sign({
    key: process.env.APNS_PRIVATE_KEY!.replace(/\\n/g, "\n"), dsaEncoding: "ieee-p1363"
  }, "base64url");
  cached = { token: input + "." + signature, until: Date.now() + 45 * 60000 };
  return cached.token;
}

export async function sendApple(teams: number[], localize: (language: string) => PushPayload) {
  if (!appleConfigured()) return 0;
  const recipients = new Set((await Promise.all(teams.map(id => kvSMembers("ios:club:" + id)))).flat());
  if (!recipients.size) return 0;
  const outcomes = await Promise.all([...recipients].map(async token => {
    const payload = localize(await kvGet("ios:language:" + token) ?? "pt");
    const status = await deliverApple(token, payload.title, payload.body, payload.url, payload.image);
    if (status === 410) await Promise.all(teams.map(id => kvSRem("ios:club:" + id, token)));
    return status;
  }));
  return outcomes.filter(status => status === 200).length;
}

export async function deliverApple(token: string, title: string, body: string, url?: string, crest?: string | null) {
  const badge=crest && /^https:\/\/(a\.espncdn\.com|imagecache\.365scores\.com|crests\.football-data\.org)\//.test(crest);
  return postApple(token,{aps:{alert:{title,body},sound:"default",...(badge?{"mutable-content":1}:{})},url,...(badge?{clubCrest:crest}:{})},false);
}

export async function sendWidgetUpdates(clubs:number[]) {
  if (!appleConfigured() || !clubs.length) return;
  const recipients = await widgetRecipients(clubs);
  let accepted=0;
  const worker=async()=>{
    while (recipients.length) {
      const token=recipients.pop()!;
      const status=await postApple(token,{aps:{"content-changed":true}},true);
      if (status===200) accepted++;
      if (status===410) await replaceWidgetTopics(token,false,[]);
    }
  };
  const count=recipients.length;
  await Promise.all(Array.from({length:Math.min(count,8)},worker));
  if (count) console.info("Widget refresh", {count,accepted});
}

async function postApple(token:string, payload:object, widget:boolean) {
  const authorization = "bearer " + bearer();
  const client = connect("https://api.push.apple.com");
  try {
    return await new Promise<number>(resolve => {
      client.on("error", () => resolve(0));
      const req = client.request({
        ":method": "POST", ":path": "/3/device/" + token,
        authorization,
        "apns-topic": widget ? "app.bancada.mobile.push-type.widgets" : "app.bancada.mobile",
        "apns-push-type": widget ? "widgets" : "alert",
        ...(widget ? {"apns-priority":"5","apns-collapse-id":"bancada-results"} : {}),
        "apns-expiration": String(Math.floor(Date.now()/1000) + (widget ? 120 : 600))
      });
      const timeout = setTimeout(() => client.destroy(), 8000);
      let status = 0;
      let reason = "";
      req.on("response", headers => { status = Number(headers[":status"]); });
      req.on("data", chunk => { reason += chunk; });
      req.on("error", () => resolve(0));
      req.on("close", () => {
        clearTimeout(timeout);
        if (status !== 200) console.warn("APNs", status, reason.slice(0, 120));
        resolve(status);
      });
      req.end(JSON.stringify(payload));
    });
  } finally { client.destroy(); }
}
