import { useEffect, useState } from "react";
import { api, type GraphEdge, type GraphNode, type Provenance } from "../lib/api";

export function Inspector({
  node,
  edge,
  nodes,
  provenance,
}: {
  node: GraphNode | null;
  edge: GraphEdge | null;
  nodes: GraphNode[];
  provenance: Provenance[];
}) {
  const [claims, setClaims] = useState<unknown[]>([]);

  useEffect(() => {
    if (!node) {
      setClaims([]);
      return;
    }
    void api.node(node.id).then((r) => setClaims(r.claims));
  }, [node]);

  if (!node && !edge) {
    return (
      <div className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
        Select a node or relationship in the universe to inspect identity, claims, and
        provenance.
        <p style={{ marginTop: 12 }}>
          Echo never treats extracted links as absolute truth — open any edge to see{" "}
          <em>why</em> it exists.
        </p>
      </div>
    );
  }

  if (edge) {
    const s = nodes.find((n) => n.id === edge.sourceId);
    const t = nodes.find((n) => n.id === edge.targetId);
    return (
      <div>
        <div className="tag" style={{ marginBottom: 10 }}>
          Relationship
        </div>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 500 }}>
          {s?.label} <span className="muted">—[{edge.predicate}]→</span> {t?.label}
        </h2>
        {edge.isConflict && (
          <div className="tag conflict" style={{ marginBottom: 10 }}>
            Tension / conflict
          </div>
        )}
        <Meta
          rows={[
            ["Confidence", edge.confidence.toFixed(2)],
            ["Valid from", edge.validFrom || "—"],
            ["Valid to", edge.validTo || "open"],
            ["Recorded", edge.createdAt.slice(0, 19)],
          ]}
        />
        <h3 style={{ fontSize: 13, marginTop: 18, color: "var(--accent)" }}>
          Why does Echo believe this?
        </h3>
        {provenance.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            No provenance rows attached.
          </p>
        ) : (
          provenance.map((p) => (
            <div
              key={p.id}
              style={{
                marginTop: 10,
                padding: 10,
                borderRadius: 10,
                border: "1px solid var(--panel-border)",
                background: "rgba(0,0,0,0.25)",
              }}
            >
              <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                {p.sourceTitle || p.sourceId} · {p.method} · conf {p.confidence.toFixed(2)}
              </div>
              <div style={{ marginTop: 6, fontSize: 13, lineHeight: 1.45 }}>
                “{p.excerpt}”
              </div>
              <div className="muted mono" style={{ fontSize: 11, marginTop: 6 }}>
                {p.location} · {p.extractedAt.slice(0, 19)}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="tag" style={{ marginBottom: 10 }}>
        {node!.type}
      </div>
      <h2 style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 500 }}>{node!.label}</h2>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
        {node!.description || "No description."}
      </p>
      {node!.aliases?.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <span className="muted" style={{ fontSize: 12 }}>
            Aliases:{" "}
          </span>
          {node!.aliases.join(", ")}
        </div>
      )}
      <Meta
        rows={[
          ["Valid from", node!.validFrom || "—"],
          ["Valid to", node!.validTo || "open"],
          ["First seen", node!.createdAt.slice(0, 19)],
        ]}
      />
      <h3 style={{ fontSize: 13, marginTop: 18, color: "var(--accent)" }}>Claims</h3>
      {claims.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          No structured claims on this node.
        </p>
      ) : (
        (claims as {
          id: string;
          predicate: string;
          objectLabel: string;
          valueDate: string | null;
          confidence: number;
          conflictGroup: string | null;
        }[]).map((c) => (
          <div
            key={c.id}
            style={{
              marginTop: 8,
              padding: 10,
              borderRadius: 10,
              border: "1px solid var(--panel-border)",
            }}
          >
            <div style={{ fontSize: 13 }}>
              {c.predicate} → <strong>{c.objectLabel}</strong>
              {c.valueDate ? ` (${c.valueDate.slice(0, 10)})` : ""}
            </div>
            <div className="muted mono" style={{ fontSize: 11, marginTop: 4 }}>
              conf {c.confidence.toFixed(2)}
              {c.conflictGroup ? ` · conflict group ${c.conflictGroup}` : ""}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function Meta({ rows }: { rows: [string, string][] }) {
  return (
    <div style={{ marginTop: 12, display: "grid", gap: 6 }}>
      {rows.map(([k, v]) => (
        <div
          key={k}
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 12,
            gap: 12,
          }}
        >
          <span className="muted">{k}</span>
          <span className="mono">{v}</span>
        </div>
      ))}
    </div>
  );
}
