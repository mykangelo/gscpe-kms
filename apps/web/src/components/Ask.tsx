"use client"
import { type FormEvent, useEffect, useRef, useState } from "react"
import Image from "next/image"

type DocFile = { title: string, url: string }
type Msg = { id: number, text: string, user?: boolean, sources?: string[], files?: DocFile[], err?: boolean }
type Props = { systemName: string, assistant: string, logo: string, unit: string, chips: string[] }

export default function Ask({ systemName, assistant, logo, unit, chips }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [q, setQ] = useState("")
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  useEffect(() => {
    document.body.classList.add("chat")
    return () => document.body.classList.remove("chat")
  }, [])
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [msgs])

  async function ask(text: string) {
    text = text.trim()
    if (!text || busy) return
    setBusy(true)
    setQ("")
    const id = nextId.current
    nextId.current += 2
    // recent turns (without the "Thinking…" placeholder or error notes) so the assistant understands follow-up questions
    const history = msgs
      .filter((m) => m.text !== "Thinking…" && !m.err)
      .slice(-6)
      .map((m) => ({ role: m.user ? "user" : "assistant", content: m.text }))
    setMsgs((m) => [...m, { id, text, user: true }, { id: id + 1, text: "Thinking…" }])
    let reply: Msg
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      })
      if (!r.ok) throw new Error()
      const j = await r.json()
      reply = { id: id + 1, text: j.answer, sources: j.sources, files: j.files }
    } catch {
      reply = { id: id + 1, text: `I can’t reach the ${systemName} server right now. Please try again in a moment or contact the Program Chair.`, err: true }
    }
    setMsgs((m) => m.map((x) => (x.id === id + 1 ? reply : x)))
    setBusy(false)
  }

  return (
    <section className="panel ask on">
      <div className="gpt">
        <div id="log">
          {!msgs.length && (
            <div className="empty">
              {logo && <Image src={logo} alt="" width={72} height={72} unoptimized />}
              <h2>How can I help you today?</h2>
              <p>Ask about programs, admission, enrollment, fees and documents.</p>
              <div className="chips">{chips.map((c) => <button key={c} onClick={() => ask(c)}>{c}</button>)}</div>
            </div>
          )}
          {msgs.map((m) => (
            <div key={m.id} className={m.user ? "m1" : "m2"}>
              {m.text}
              {!!m.sources?.length && <div className="src">Sources: {m.sources.join(" · ")}</div>}
              {!!m.files?.length && (
                <div className="dls" style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {(m.files ?? []).map((f) => (
                    <a
                      key={f.url}
                      href={f.url}
                      download
                      style={{
                        display: "inline-block",
                        padding: "7px 14px",
                        borderRadius: 8,
                        border: "1px solid rgba(94, 234, 212, 0.55)",
                        color: "#5eead4",
                        fontSize: 13,
                        textDecoration: "none",
                      }}
                    >
                      ⬇ Download {f.title} ({(f.url.split(".").pop() || "file").toUpperCase()})
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div ref={end} />
        </div>
        <form className="gf" onSubmit={(e: FormEvent) => { e.preventDefault(); ask(q) }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Message ${assistant}`} aria-label="Your question" autoComplete="off" />
          <button aria-label="Send" disabled={busy}>↑</button>
        </form>
        <p className="gn">{assistant} answers from official {unit || systemName} content. Confirm important details with the Program Chair.</p>
      </div>
    </section>
  )
}