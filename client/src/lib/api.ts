const BASE = import.meta.env.VITE_API_URL || "";

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ? JSON.stringify(err.error) : res.statusText);
  }
  return res.json() as Promise<T>;
}

export type NodeType =
  | "concept"
  | "entity"
  | "person"
  | "organization"
  | "technology"
  | "location"
  | "event"
  | "claim";

export interface GraphNode {
  id: string;
  label: string;
  type: NodeType;
  description: string;
  aliases: string[];
  embedding: number[];
  validFrom: string | null;
  validTo: string | null;
  createdAt: string;
  updatedAt: string;
  meta: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  predicate: string;
  confidence: number;
  validFrom: string | null;
  validTo: string | null;
  isConflict: boolean;
  createdAt: string;
}

export interface Provenance {
  id: string;
  edgeId: string | null;
  claimId: string | null;
  sourceId: string;
  location: string;
  excerpt: string;
  method: string;
  confidence: number;
  extractedAt: string;
  sourceTitle?: string;
}

export const api = {
  graph: (asOf?: string | null) =>
    json<{ nodes: GraphNode[]; edges: GraphEdge[]; asOf: string | null }>(
      `/api/graph${asOf ? `?asOf=${encodeURIComponent(asOf)}` : ""}`
    ),
  search: (q: string) =>
    json<{ results: GraphNode[] }>(`/api/search?q=${encodeURIComponent(q)}`),
  path: (from: string, to: string) =>
    json<{ path: string[] }>(
      `/api/path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),
  node: (id: string) =>
    json<{ node: GraphNode; claims: unknown[] }>(`/api/nodes/${id}`),
  provenance: (edgeId: string) =>
    json<{ provenance: Provenance[] }>(`/api/edges/${edgeId}/provenance`),
  sources: () => json<{ sources: unknown[] }>(`/api/sources`),
  conflicts: () => json<{ conflicts: unknown[] }>(`/api/conflicts`),
  job: (id: string) => json<Record<string, unknown>>(`/api/jobs/${id}`),
  ingest: (body: {
    kind: string;
    title: string;
    text?: string;
    uri?: string;
  }) =>
    json<{ sourceId: string; jobId: string }>(`/api/ingest`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  ask: (question: string) =>
    json<{ answer: string; evidenceNodeIds: string[]; path?: string[] }>(
      `/api/ai/ask`,
      { method: "POST", body: JSON.stringify({ question }) }
    ),
};
