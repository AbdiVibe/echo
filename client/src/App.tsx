import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type GraphEdge, type GraphNode, type Provenance } from "./lib/api";
import { GraphCanvas } from "./components/GraphCanvas";
import { Inspector } from "./components/Inspector";
import { IngestPanel } from "./components/IngestPanel";
import { SearchBar } from "./components/SearchBar";
import { Timeline } from "./components/Timeline";
import { AiPanel } from "./components/AiPanel";
import { TopBar } from "./components/TopBar";

export default function App() {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [provenance, setProvenance] = useState<Provenance[]>([]);
  const [highlightPath, setHighlightPath] = useState<string[]>([]);
  const [highlightNodes, setHighlightNodes] = useState<string[]>([]);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [minConfidence, setMinConfidence] = useState(0.3);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [tensionOnly, setTensionOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rightTab, setRightTab] = useState<"inspect" | "ingest" | "ai">("inspect");

  const refresh = useCallback(async () => {
    const g = await api.graph(asOf);
    setNodes(g.nodes);
    setEdges(g.edges);
    setLoading(false);
  }, [asOf]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!selectedEdgeId) {
      setProvenance([]);
      return;
    }
    void api.provenance(selectedEdgeId).then((r) => setProvenance(r.provenance));
  }, [selectedEdgeId]);

  const filtered = useMemo(() => {
    let e = edges.filter((x) => x.confidence >= minConfidence);
    if (tensionOnly) e = e.filter((x) => x.isConflict);
    let n = nodes;
    if (typeFilter !== "all") n = n.filter((x) => x.type === typeFilter);
    const ids = new Set(n.map((x) => x.id));
    e = e.filter((x) => ids.has(x.sourceId) && ids.has(x.targetId));
    // keep nodes that appear in edges or are selected
    const used = new Set<string>();
    e.forEach((x) => {
      used.add(x.sourceId);
      used.add(x.targetId);
    });
    if (selectedNodeId) used.add(selectedNodeId);
    highlightPath.forEach((id) => used.add(id));
    highlightNodes.forEach((id) => used.add(id));
    n = n.filter((x) => used.has(x.id) || typeFilter !== "all");
    if (typeFilter === "all" && !tensionOnly) {
      // show all nodes even if isolated
      n = nodes.filter((x) => typeFilter === "all" || x.type === typeFilter);
    }
    return { nodes: n, edges: e };
  }, [
    nodes,
    edges,
    minConfidence,
    typeFilter,
    tensionOnly,
    selectedNodeId,
    highlightPath,
    highlightNodes,
  ]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) || null;

  const onSelectNode = (id: string | null) => {
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setRightTab("inspect");
  };

  const onSelectEdge = (id: string | null) => {
    setSelectedEdgeId(id);
    setRightTab("inspect");
  };

  const onPath = async (from: string, to: string) => {
    const { path } = await api.path(from, to);
    setHighlightPath(path);
    setHighlightNodes([]);
  };

  const onSearchSelect = (id: string) => {
    setSelectedNodeId(id);
    setHighlightNodes([id]);
    setRightTab("inspect");
  };

  const onAiEvidence = (ids: string[], path?: string[]) => {
    setHighlightNodes(ids);
    if (path) setHighlightPath(path);
  };

  return (
    <div style={{ height: "100%", display: "grid", gridTemplateRows: "52px 1fr" }}>
      <TopBar
        nodeCount={nodes.length}
        edgeCount={edges.length}
        tensionOnly={tensionOnly}
        onToggleTension={() => setTensionOnly((v) => !v)}
        onRefresh={() => void refresh()}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "280px 1fr 340px",
          minHeight: 0,
          gap: 12,
          padding: 12,
        }}
      >
        <aside className="panel" style={{ padding: 14, overflow: "auto", minHeight: 0 }}>
          <SearchBar onSelect={onSearchSelect} />
          <div style={{ marginTop: 16 }}>
            <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
              Filters
            </div>
            <label className="muted" style={{ fontSize: 12, display: "block" }}>
              Min confidence: {minConfidence.toFixed(2)}
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={minConfidence}
              onChange={(e) => setMinConfidence(Number(e.target.value))}
            />
            <label className="muted" style={{ fontSize: 12, display: "block", marginTop: 10 }}>
              Entity type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{
                width: "100%",
                marginTop: 6,
                background: "rgba(0,0,0,0.35)",
                border: "1px solid var(--panel-border)",
                borderRadius: 8,
                padding: "0.45rem",
                color: "var(--text)",
              }}
            >
              <option value="all">All</option>
              <option value="concept">Concept</option>
              <option value="technology">Technology</option>
              <option value="organization">Organization</option>
              <option value="event">Event</option>
              <option value="claim">Claim</option>
              <option value="entity">Entity</option>
            </select>
          </div>
          <Timeline asOf={asOf} onChange={setAsOf} />
          <div style={{ marginTop: 18 }}>
            <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
              Path finding
            </div>
            <PathFinder nodes={nodes} onPath={onPath} onClear={() => setHighlightPath([])} />
          </div>
        </aside>

        <main
          className="panel"
          style={{
            position: "relative",
            overflow: "hidden",
            minHeight: 0,
            background:
              "radial-gradient(ellipse at center, rgba(20,30,55,0.9) 0%, rgba(5,7,12,0.95) 70%)",
          }}
        >
          {loading ? (
            <div
              className="muted"
              style={{
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
              }}
            >
              Aligning observatory…
            </div>
          ) : (
            <GraphCanvas
              nodes={filtered.nodes}
              edges={filtered.edges}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdgeId}
              highlightPath={highlightPath}
              highlightNodes={highlightNodes}
              onSelectNode={onSelectNode}
              onSelectEdge={onSelectEdge}
            />
          )}
        </main>

        <aside className="panel" style={{ padding: 0, overflow: "hidden", minHeight: 0, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", borderBottom: "1px solid var(--panel-border)" }}>
            {(
              [
                ["inspect", "Inspect"],
                ["ingest", "Ingest"],
                ["ai", "AI"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                className={rightTab === id ? "active" : ""}
                style={{
                  flex: 1,
                  borderRadius: 0,
                  border: "none",
                  borderBottom:
                    rightTab === id ? "2px solid var(--accent)" : "2px solid transparent",
                }}
                onClick={() => setRightTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div style={{ padding: 14, overflow: "auto", flex: 1 }}>
            {rightTab === "inspect" && (
              <Inspector
                node={selectedNode}
                edge={selectedEdge}
                nodes={nodes}
                provenance={provenance}
              />
            )}
            {rightTab === "ingest" && (
              <IngestPanel onComplete={() => void refresh()} />
            )}
            {rightTab === "ai" && <AiPanel onEvidence={onAiEvidence} />}
          </div>
        </aside>
      </div>
    </div>
  );
}

function PathFinder({
  nodes,
  onPath,
  onClear,
}: {
  nodes: GraphNode[];
  onPath: (from: string, to: string) => void;
  onClear: () => void;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <select
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        style={selectStyle}
      >
        <option value="">From…</option>
        {nodes.map((n) => (
          <option key={n.id} value={n.id}>
            {n.label}
          </option>
        ))}
      </select>
      <select value={to} onChange={(e) => setTo(e.target.value)} style={selectStyle}>
        <option value="">To…</option>
        {nodes.map((n) => (
          <option key={n.id} value={n.id}>
            {n.label}
          </option>
        ))}
      </select>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          disabled={!from || !to}
          onClick={() => onPath(from, to)}
          style={{ flex: 1 }}
        >
          Trace path
        </button>
        <button onClick={onClear}>Clear</button>
      </div>
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(0,0,0,0.35)",
  border: "1px solid var(--panel-border)",
  borderRadius: 8,
  padding: "0.45rem",
  color: "var(--text)",
};
