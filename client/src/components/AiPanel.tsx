import { useState } from "react";
import { api } from "../lib/api";

const SUGGESTIONS = [
  "How are Nuclear Fusion and Energy Policy connected?",
  "Show me contradictory claims",
  "What changed recently?",
  "things related to renewable energy storage",
  "Why are ITER and Construction Delay connected?",
];

export function AiPanel({
  onEvidence,
}: {
  onEvidence: (ids: string[], path?: string[]) => void;
}) {
  const [q, setQ] = useState(SUGGESTIONS[0]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async (question: string) => {
    setBusy(true);
    setAnswer(null);
    try {
      const r = await api.ask(question);
      setAnswer(r.answer);
      onEvidence(r.evidenceNodeIds, r.path);
    } catch (e) {
      setAnswer(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.45, margin: 0 }}>
        The AI is an interpreter of the graph. It will not invent relationships that are not
        stored with evidence.
      </p>
      <textarea rows={3} value={q} onChange={(e) => setQ(e.target.value)} />
      <button disabled={busy || !q.trim()} onClick={() => void ask(q)}>
        {busy ? "Consulting graph…" : "Ask"}
      </button>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            style={{ fontSize: 11 }}
            onClick={() => {
              setQ(s);
              void ask(s);
            }}
          >
            {s.length > 42 ? s.slice(0, 42) + "…" : s}
          </button>
        ))}
      </div>
      {answer && (
        <pre
          style={{
            whiteSpace: "pre-wrap",
            fontFamily: "var(--font)",
            fontSize: 13,
            lineHeight: 1.5,
            margin: 0,
            padding: 12,
            borderRadius: 10,
            border: "1px solid var(--panel-border)",
            background: "rgba(0,0,0,0.3)",
          }}
        >
          {answer}
        </pre>
      )}
    </div>
  );
}
