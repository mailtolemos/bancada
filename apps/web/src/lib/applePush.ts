import { createSign } from "node:crypto";
import { connect } from "node:http2";
import { kvSMembers, kvSRem } from "./kv";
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

export async function sendApple(teams: number[], payload: PushPayload) {
  if (!appleConfigured()) return 0;
  const recipients = new Set((await Promise.all(teams.map(id => kvSMembers("ios:club:" + id)))).flat());
  if (!recipients.size) return 0;
  const authorization = "bearer " + bearer();
  const client = connect("https://api.push.apple.com");
  client.on("error", () => {});
  let sent = 0;
  try {
    for (const token of recipients) {
      const status = await new Promise<number>(resolve => {
        const req = client.request({ ":method": "POST", ":path": "/3/device/" + token,
          authorization, "apns-topic": "app.bancada.mobile", "apns-push-type": "alert",
          "apns-expiration": String(Math.floor(Date.now()/1000) + 600) });
        req.setTimeout(8000, () => req.destroy());
        let code = 0;
        req.on("response", headers => { code = Number(headers[":status"]); });
        req.on("error", () => resolve(0));
        req.on("close", () => resolve(code));
        req.resume();
        req.end(JSON.stringify({ aps: { alert: { title: payload.title, body: payload.body }, sound: "default" }, url: payload.url }));
      });
      if (status === 200) sent++;
      if (status === 410) await Promise.all(teams.map(id => kvSRem("ios:club:" + id, token)));
    }
  } finally { client.close(); }
  return sent;
}
