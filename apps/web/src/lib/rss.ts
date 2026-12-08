import { decodeHTMLStrict } from "entities";
import Parser from "rss-parser";

export function cleanFeedText(input: string): string {
  let text = input;
  for (let pass = 0; pass < 4; pass++) {
    const decoded = decodeHTMLStrict(text);
    if (decoded === text) break;
    text = decoded;
  }
  return text.replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/\{[A-Z_]+\|[^|}]*\|([^}]*)\}/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/\s+/gu, " ").trim().normalize("NFC");
}

function decodeFeed(bytes: Buffer, contentType: string) {
  const declaration = bytes.subarray(0, 256).toString("latin1");
  const encoding = contentType.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1]
    ?? declaration.match(/<\?xml[^>]+encoding=["']([^"']+)/i)?.[1];
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return new TextDecoder(encoding && !/^utf-?8$/i.test(encoding) ? encoding : "windows-1252").decode(bytes); }
}

/** Fetch with the standard URL API; rss-parser only handles the XML. */
export function createFeedParser(options: Parser.ParserOptions<Record<string, unknown>, Record<string, unknown>>) {
  const parser = new Parser(options);
  return {
    async parseURL(address: string) {
      const url = new URL(address);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Unsupported feed protocol");
      }
      const response = await fetch(url, {
        headers: options.headers,
        signal: AbortSignal.timeout(options.timeout ?? 4500),
        cache: "no-store",
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Feed HTTP ${response.status}`);
      }
      // Bound untrusted feed bodies before parsing them in memory.
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Empty feed response");
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 5 * 1024 * 1024) throw new Error("Feed exceeds 5 MiB");
          chunks.push(value);
        }
      } finally {
        await reader.cancel();
      }
      return parser.parseString(decodeFeed(Buffer.concat(chunks), response.headers.get("content-type") ?? ""));
    },
  };
}
