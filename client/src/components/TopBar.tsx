export function TopBar({
  nodeCount,
  edgeCount,
  tensionOnly,
  onToggleTension,
  onRefresh,
}: {
  nodeCount: number;
  edgeCount: number;
  tensionOnly: boolean;
  onToggleTension: () => void;
  onRefresh: () => void;
}) {
  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 16px",
        borderBottom: "1px solid var(--panel-border)",
        background: "rgba(8, 12, 22, 0.9)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background:
              "conic-gradient(from 180deg, #5ce1c5, #7aa2ff, #c084fc, #5ce1c5)",
            boxShadow: "0 0 18px rgba(92,225,197,0.35)",
          }}
        />
        <div>
          <div style={{ fontWeight: 600, letterSpacing: "0.08em" }}>ECHO</div>
          <div className="muted mono" style={{ fontSize: 11 }}>
            living knowledge graph
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="tag mono">
          {nodeCount} nodes · {edgeCount} edges
        </span>
        <button className={tensionOnly ? "active" : ""} onClick={onToggleTension}>
          Tension
        </button>
        <button onClick={onRefresh}>Refresh</button>
      </div>
    </header>
  );
}
