import { useEffect, useMemo, useRef } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";
import type { GraphEdge, GraphNode } from "../lib/api";

const TYPE_COLOR: Record<string, string> = {
  concept: "#7aa2ff",
  technology: "#5ce1c5",
  organization: "#c084fc",
  event: "#f0c14a",
  claim: "#ff6b8a",
  entity: "#9aa7c0",
  person: "#f472b6",
  location: "#34d399",
};

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  highlightPath: string[];
  highlightNodes: string[];
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
}

export function GraphCanvas({
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  highlightPath,
  highlightNodes,
  onSelectNode,
  onSelectEdge,
}: Props) {
  const ref = useRef<ForceGraphMethods | undefined>(undefined);
  const pathSet = useMemo(() => new Set(highlightPath), [highlightPath]);
  const hiSet = useMemo(() => new Set(highlightNodes), [highlightNodes]);

  const data = useMemo(() => {
    return {
      nodes: nodes.map((n) => ({
        id: n.id,
        name: n.label,
        type: n.type,
        val: n.type === "claim" ? 1.2 : 2,
      })),
      links: edges.map((e) => ({
        id: e.id,
        source: e.sourceId,
        target: e.targetId,
        predicate: e.predicate,
        confidence: e.confidence,
        isConflict: e.isConflict,
      })),
    };
  }, [nodes, edges]);

  useEffect(() => {
    const fg = ref.current;
    if (!fg) return;
    fg.d3Force("charge")?.strength(-180);
    fg.d3Force("link")?.distance(70);
  }, []);

  return (
    <ForceGraph2D
      ref={ref as never}
      graphData={data}
      backgroundColor="rgba(0,0,0,0)"
      nodeRelSize={5}
      linkDirectionalParticles={1}
      linkDirectionalParticleSpeed={(l) => 0.002 + (l as { confidence: number }).confidence * 0.004}
      linkDirectionalParticleWidth={(l) =>
        (l as { isConflict: boolean }).isConflict ? 2.5 : 1.2
      }
      linkColor={(l) => {
        const link = l as {
          id: string;
          isConflict: boolean;
          source: { id: string } | string;
          target: { id: string } | string;
        };
        if (selectedEdgeId && link.id === selectedEdgeId) return "#ffffff";
        if (link.isConflict) return "rgba(255,107,138,0.85)";
        const s = typeof link.source === "object" ? link.source.id : link.source;
        const t = typeof link.target === "object" ? link.target.id : link.target;
        if (pathSet.has(s) && pathSet.has(t)) return "rgba(92,225,197,0.95)";
        return "rgba(120,150,200,0.28)";
      }}
      linkWidth={(l) => {
        const link = l as { id: string; isConflict: boolean; confidence: number };
        if (selectedEdgeId === link.id) return 2.5;
        if (link.isConflict) return 2;
        return 0.6 + link.confidence;
      }}
      linkLabel={(l) => (l as { predicate: string }).predicate}
      nodeCanvasObject={(node, ctx, globalScale) => {
        const n = node as {
          id: string;
          name: string;
          type: string;
          x?: number;
          y?: number;
        };
        const x = n.x || 0;
        const y = n.y || 0;
        const selected = n.id === selectedNodeId;
        const onPath = pathSet.has(n.id);
        const hi = hiSet.has(n.id);
        const color = TYPE_COLOR[n.type] || "#9aa7c0";
        const r = (selected || onPath || hi ? 7 : 5) / Math.sqrt(Math.max(globalScale, 0.5));

        ctx.beginPath();
        ctx.arc(x, y, r + 3 / globalScale, 0, 2 * Math.PI);
        ctx.fillStyle =
          selected || onPath || hi
            ? "rgba(92,225,197,0.18)"
            : "rgba(255,255,255,0.03)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = selected ? 16 : 6;
        ctx.fill();
        ctx.shadowBlur = 0;

        const label = n.name;
        const fontSize = 11 / Math.sqrt(Math.max(globalScale, 0.6));
        ctx.font = `${fontSize}px Outfit, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "rgba(230,236,248,0.9)";
        ctx.fillText(label, x, y + r + 2);
      }}
      onNodeClick={(node) => onSelectNode((node as { id: string }).id)}
      onLinkClick={(link) => onSelectEdge((link as { id: string }).id)}
      onBackgroundClick={() => {
        onSelectNode(null);
        onSelectEdge(null);
      }}
      cooldownTicks={80}
    />
  );
}
