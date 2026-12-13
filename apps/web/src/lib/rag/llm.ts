import { cfg } from "./config";

export type Turn = { role: "user" | "assistant"; content: string };

/** One call to the Anthropic Messages API. The key is read on the server only. */
export async function claude(opts: { system: string; messages: Turn[]; max?: number; model?: string; temperature?: number }): Promise<string> {
  const key = cfg.aiKey();
  if (!key) throw new Error("no AI key");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: opts.model || cfg.aiModel(), max_tokens: opts.max ?? 700, temperature: opts.temperature ?? 0, system: opts.system, messages: opts.messages }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!r.ok) throw new Error("AI " + r.status);
  const j = await r.json();
  return String(j.content?.find((b: { type: string }) => b.type === "text")?.text || "").trim();
}
