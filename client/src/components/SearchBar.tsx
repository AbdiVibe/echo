import { useState } from "react";
import { api, type GraphNode } from "../lib/api";

export function SearchBar({ onSelect }: { onSelect: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GraphNode[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try {
      const r = await api.search(q.trim());
      setResults(r.results);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
        Semantic search
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          placeholder="renewable energy storage…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void run()}
        />
        <button onClick={() => void run()} disabled={busy}>
          {busy ? "…" : "Go"}
        </button>
      </div>
      <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
        {results.map((n) => (
          <button
            key={n.id}
            onClick={() => onSelect(n.id)}
            style={{ textAlign: "left", fontSize: 13 }}
          >
            <span style={{ color: "var(--accent)" }}>{n.label}</span>
            <span className="muted"> · {n.type}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
