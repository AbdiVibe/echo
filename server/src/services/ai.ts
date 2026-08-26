import type { GraphService } from "./graph.js";

/**
 * Graph-grounded interpreter. Never invents edges.
 * Optional OPENAI_API_KEY can be wired later; MVP uses structured local answers.
 */
export function answerFromGraph(
  graph: GraphService,
  question: string
): { answer: string; evidenceNodeIds: string[]; path?: string[] } {
  const q = question.toLowerCase();
  const snapshot = graph.getSnapshot();
  const labels = snapshot.nodes.map((n) => n.label);

  // Path questions
  const pathMatch = q.match(
    /(?:how are|path between|connect(?:ion)? between)\s+(.+?)\s+and\s+(.+?)(?:\s+connected)?[\?\.\s]*$/i
  );
  if (pathMatch || q.includes("connected") || q.includes("path between")) {
    const findNode = (name: string) =>
      snapshot.nodes.find((n) => n.label.toLowerCase() === name.trim().toLowerCase()) ||
      snapshot.nodes.find((n) => n.label.toLowerCase().includes(name.trim().toLowerCase()));

    let aName = pathMatch?.[1];
    let bName = pathMatch?.[2];
    if (!aName || !bName) {
      // try "A and B"
      const parts = question.split(/\band\b/i);
      if (parts.length >= 2) {
        aName = parts[0]
          .replace(/how are|path between|connection between|connected/gi, "")
          .trim();
        bName = parts[1]
          .replace(/connected/gi, "")
          .replace(/[\?\.]/g, "")
          .trim();
      }
    }
    if (aName && bName) {
      const a = findNode(aName);
      const b = findNode(bName);
      if (a && b) {
        const path = graph.shortestPath(a.id, b.id);
        if (path.length) {
          const pathLabels = path
            .map((id) => snapshot.nodes.find((n) => n.id === id)?.label || id)
            .join(" → ");
          return {
            answer: `Grounded path (${path.length - 1} hops):\n${pathLabels}\n\nThis path uses only edges present in the graph. Inspect any hop for provenance.`,
            evidenceNodeIds: path,
            path,
          };
        }
        return {
          answer: `No path exists in the current graph between “${a.label}” and “${b.label}”. Echo will not invent a connection.`,
          evidenceNodeIds: [a.id, b.id],
        };
      }
    }
  }

  // Contradictions
  if (q.includes("contradict") || q.includes("conflict") || q.includes("disagree") || q.includes("controversial")) {
    const conflicts = graph.detectConflicts();
    if (conflicts.length === 0) {
      const tensionEdges = snapshot.edges.filter((e) => e.isConflict);
      if (tensionEdges.length === 0) {
        return {
          answer: "No explicit contradictory claims are currently recorded in the graph.",
          evidenceNodeIds: [],
        };
      }
      return {
        answer: `Found ${tensionEdges.length} tension edge(s) marked as conflicts. Open Tension mode in the UI to highlight them. Each conflict edge retains dual provenance.`,
        evidenceNodeIds: tensionEdges.flatMap((e) => [e.sourceId, e.targetId]),
      };
    }
    const lines = conflicts.map((c) => {
      const dates = c.claims.map((x) => x.valueDate || x.objectLabel).join(" vs ");
      return `• Group ${c.group}: ${c.claims.length} claims (${dates})`;
    });
    return {
      answer: `Contradiction groups:\n${lines.join("\n")}\n\nEcho surfaces conflicts rather than picking a winner.`,
      evidenceNodeIds: conflicts.flatMap((c) => c.claims.map((x) => x.subjectId)),
    };
  }

  // Why connected
  if (q.includes("why") && (q.includes("connect") || q.includes("related"))) {
    const hits = graph.search(question, 6);
    if (hits.length >= 2) {
      const path = graph.shortestPath(hits[0].id, hits[1].id);
      if (path.length >= 2) {
        // pull provenance on first edge of path if possible
        const edges = snapshot.edges;
        const e = edges.find(
          (edge) =>
            (edge.sourceId === path[0] && edge.targetId === path[1]) ||
            (edge.sourceId === path[1] && edge.targetId === path[0])
        );
        let provText = "No provenance rows attached to the first hop.";
        if (e) {
          const prov = graph.getProvenanceForEdge(e.id);
          if (prov.length) {
            provText = prov
              .map(
                (p) =>
                  `— ${p.sourceTitle || p.sourceId} (${p.method}, conf ${p.confidence.toFixed(2)}): “${p.excerpt}”`
              )
              .join("\n");
          }
        }
        const labels = path
          .map((id) => snapshot.nodes.find((n) => n.id === id)?.label)
          .join(" → ");
        return {
          answer: `These concepts are linked in the graph along:\n${labels}\n\nEvidence:\n${provText}`,
          evidenceNodeIds: path,
          path,
        };
      }
    }
  }

  // Temporal / change
  if (q.includes("change") || q.includes("over time") || q.includes("recent") || q.includes("timeline")) {
    const recent = [...snapshot.edges]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8);
    const lines = recent.map((e) => {
      const s = snapshot.nodes.find((n) => n.id === e.sourceId)?.label;
      const t = snapshot.nodes.find((n) => n.id === e.targetId)?.label;
      return `• ${s} —[${e.predicate}]→ ${t} (${e.createdAt.slice(0, 10)}, conf ${e.confidence.toFixed(2)})`;
    });
    return {
      answer: `Most recently recorded relationships:\n${lines.join("\n")}\n\nUse the timeline control to filter the universe to a past valid-time.`,
      evidenceNodeIds: recent.flatMap((e) => [e.sourceId, e.targetId]),
    };
  }

  // Generic conceptual search answer
  const hits = graph.search(question, 8);
  if (hits.length === 0) {
    return {
      answer: `No nodes in the graph match “${question}”. Add sources that discuss this topic, then ask again. Echo will not invent entities.`,
      evidenceNodeIds: [],
    };
  }

  const lines = hits.map(
    (n) => `• ${n.label} (${n.type})${n.description ? ` — ${n.description.slice(0, 100)}` : ""}`
  );
  return {
    answer: `Graph-grounded matches for your question:\n${lines.join("\n")}\n\nSelect any node on the canvas to inspect claims and provenance. Labels in the universe: ${labels.slice(0, 12).join(", ")}${labels.length > 12 ? "…" : ""}.`,
    evidenceNodeIds: hits.map((h) => h.id),
  };
}
