import { useState } from "react";
import { api } from "../lib/api";

export function IngestPanel({ onComplete }: { onComplete: () => void }) {
  const [title, setTitle] = useState("User source");
  const [text, setText] = useState(
    "Solid-state batteries may reshape grid storage for renewable energy, complementing pumped hydro and lithium-ion systems."
  );
  const [uri, setUri] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setStatus("queued");
    try {
      const { jobId } = await api.ingest({
        kind: uri ? "url" : "text",
        title: title || "Untitled source",
        text: text || undefined,
        uri: uri || undefined,
      });
      // poll job
      for (let i = 0; i < 40; i++) {
        const job = await api.job(jobId);
        setStatus(`${job.stage} (${Math.round(Number(job.progress) * 100)}%)`);
        if (job.stage === "done" || job.stage === "error") {
          if (job.stage === "error") setStatus(`error: ${job.error}`);
          else setStatus("done — graph updated");
          onComplete();
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.45, margin: 0 }}>
        Feed Echo text or a URL. The async pipeline parses, extracts, resolves entities, attaches
        provenance, and commits graph updates.
      </p>
      <label className="muted" style={{ fontSize: 12 }}>
        Title
      </label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="muted" style={{ fontSize: 12 }}>
        URL (optional)
      </label>
      <input
        placeholder="https://…"
        value={uri}
        onChange={(e) => setUri(e.target.value)}
      />
      <label className="muted" style={{ fontSize: 12 }}>
        Text
      </label>
      <textarea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        style={{ resize: "vertical" }}
      />
      <button disabled={busy} onClick={() => void submit()}>
        {busy ? "Ingesting…" : "Ingest into universe"}
      </button>
      {status && (
        <div className="mono" style={{ fontSize: 12, color: "var(--accent)" }}>
          pipeline: {status}
        </div>
      )}
    </div>
  );
}
