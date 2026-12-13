import { cfg } from "./config";

export type Turn = { role: "user" | "assistant"; content: string };

/** One call to the Anthropic Messages API. The key is read on the server only. */
export async function claude(opts: { system: string; messages: Turn[]; max?: number; model?: string; temperature?: number }): Promise<string> {
  const key = cfg.aiKey();
  if (!key) throw new Error("no AI key");
  const send = (withTemp: boolean) => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: opts.model || cfg.aiModel(), max_tokens: opts.max ?? 1000, system: opts.system, messages: opts.messages,
      ...(withTemp ? { temperature: opts.temperature ?? 0 } : {}),
    }),
    signal: AbortSignal.timeout(45_000),
  });
  let r = await send(true);
  // some newer models do not accept a temperature setting; retry once without it
  if (r.status === 400) { const t = await r.clone().text().catch(() => ""); if (/temperature/i.test(t)) r = await send(false); }
  if (!r.ok) {
    const detail = (await r.text().catch(() => "")).slice(0, 300);
    throw new Error(`AI ${r.status} ${detail}`);
  }
  const j = await r.json();
  return String(j.content?.find((b: { type: string }) => b.type === "text")?.text || "").trim();
}
