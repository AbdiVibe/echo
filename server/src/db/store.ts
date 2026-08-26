import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nanoid } from "nanoid";
import type {
  Claim,
  GraphEdge,
  GraphNode,
  Job,
  JobStage,
  NodeType,
  Provenance,
  Source,
  SourceKind,
} from "../types/index.js";
import { cosine, embedText } from "../services/embed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const dataDir = path.resolve(__dirname, "../../data");
export const dbPath = path.join(dataDir, "echo.json");

export interface EchoDB {
  sources: Source[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  provenance: Provenance[];
  claims: Claim[];
  jobs: Job[];
}

function empty(): EchoDB {
  return {
    sources: [],
    nodes: [],
    edges: [],
    provenance: [],
    claims: [],
    jobs: [],
  };
}

export class Store {
  data: EchoDB;

  constructor() {
    fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(dbPath)) {
      this.data = JSON.parse(fs.readFileSync(dbPath, "utf8")) as EchoDB;
    } else {
      this.data = empty();
      this.persist();
    }
  }

  persist() {
    fs.writeFileSync(dbPath, JSON.stringify(this.data, null, 2));
  }

  reset() {
    this.data = empty();
    this.persist();
  }

  getSnapshot(asOf?: string | null) {
    const nodes = this.data.nodes;
    const edges = this.data.edges;
    if (!asOf) return { nodes, edges, asOf: null as string | null };

    const t = new Date(asOf).getTime();
    const inWindow = (from: string | null, to: string | null, created: string) => {
      const start = from ? new Date(from).getTime() : new Date(created).getTime();
      const end = to ? new Date(to).getTime() : Infinity;
      return start <= t && t < end;
    };

    const filteredNodes = nodes.filter((n) =>
      inWindow(n.validFrom, n.validTo, n.createdAt)
    );
    const nodeIds = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = edges.filter(
      (e) =>
        nodeIds.has(e.sourceId) &&
        nodeIds.has(e.targetId) &&
        inWindow(e.validFrom, e.validTo, e.createdAt)
    );
    return { nodes: filteredNodes, edges: filteredEdges, asOf };
  }

  getNode(id: string) {
    return this.data.nodes.find((n) => n.id === id) || null;
  }

  upsertNode(input: {
    id?: string;
    label: string;
    type: NodeType;
    description?: string;
    aliases?: string[];
    validFrom?: string | null;
    validTo?: string | null;
    meta?: Record<string, unknown>;
    createdAt?: string;
  }): GraphNode {
    const now = new Date().toISOString();
    const embedding = embedText(
      `${input.label} ${input.description || ""} ${(input.aliases || []).join(" ")}`
    );

    if (input.id) {
      const existing = this.getNode(input.id);
      if (existing) {
        existing.label = input.label;
        existing.type = input.type;
        existing.description = input.description ?? existing.description;
        existing.aliases = Array.from(
          new Set([...existing.aliases, ...(input.aliases || [])])
        );
        existing.embedding = embedding;
        existing.updatedAt = now;
        existing.meta = { ...existing.meta, ...(input.meta || {}) };
        this.persist();
        return existing;
      }
    }

    const node: GraphNode = {
      id: input.id || nanoid(12),
      label: input.label,
      type: input.type,
      description: input.description || "",
      aliases: input.aliases || [],
      embedding,
      validFrom: input.validFrom ?? null,
      validTo: input.validTo ?? null,
      createdAt: input.createdAt || now,
      updatedAt: now,
      meta: input.meta || {},
    };
    this.data.nodes.push(node);
    this.persist();
    return node;
  }

  findByLabel(label: string): GraphNode | null {
    const needle = label.toLowerCase();
    const exact = this.data.nodes.find((n) => n.label.toLowerCase() === needle);
    if (exact) return exact;
    return (
      this.data.nodes.find((n) =>
        n.aliases.some((a) => a.toLowerCase() === needle)
      ) || null
    );
  }

  resolveEntity(
    label: string,
    type: NodeType,
    description = ""
  ): { node: GraphNode; action: "exact" | "alias" | "embed" | "create" } {
    const exact = this.findByLabel(label);
    if (exact) return { node: exact, action: "exact" };

    const vec = embedText(`${label} ${description}`);
    let best: { node: GraphNode; score: number } | null = null;
    for (const node of this.data.nodes) {
      if (node.type !== type && type !== "concept") continue;
      const score = cosine(vec, node.embedding);
      if (!best || score > best.score) best = { node, score };
    }
    if (best && best.score >= 0.86) {
      const merged = this.upsertNode({
        id: best.node.id,
        label: best.node.label,
        type: best.node.type,
        description: best.node.description || description,
        aliases: [...best.node.aliases, label],
      });
      return { node: merged, action: "embed" };
    }
    return {
      node: this.upsertNode({ label, type, description }),
      action: "create",
    };
  }

  ensureEdge(input: {
    sourceId: string;
    targetId: string;
    predicate: string;
    confidence: number;
    validFrom?: string | null;
    validTo?: string | null;
    isConflict?: boolean;
    createdAt?: string;
  }): GraphEdge {
    const existing = this.data.edges.find(
      (e) =>
        e.sourceId === input.sourceId &&
        e.targetId === input.targetId &&
        e.predicate === input.predicate
    );
    if (existing) {
      existing.confidence = Math.min(
        0.99,
        Math.max(existing.confidence, input.confidence) + 0.05
      );
      if (input.isConflict) existing.isConflict = true;
      this.persist();
      return existing;
    }
    const edge: GraphEdge = {
      id: nanoid(12),
      sourceId: input.sourceId,
      targetId: input.targetId,
      predicate: input.predicate,
      confidence: input.confidence,
      validFrom: input.validFrom ?? null,
      validTo: input.validTo ?? null,
      isConflict: Boolean(input.isConflict),
      createdAt: input.createdAt || new Date().toISOString(),
    };
    this.data.edges.push(edge);
    this.persist();
    return edge;
  }

  addProvenance(
    p: Omit<Provenance, "id" | "extractedAt"> & { extractedAt?: string }
  ): Provenance {
    const row: Provenance = {
      id: nanoid(12),
      extractedAt: p.extractedAt || new Date().toISOString(),
      edgeId: p.edgeId,
      claimId: p.claimId,
      sourceId: p.sourceId,
      location: p.location,
      excerpt: p.excerpt,
      method: p.method,
      confidence: p.confidence,
    };
    this.data.provenance.push(row);
    this.persist();
    return row;
  }

  addClaim(c: Omit<Claim, "id" | "createdAt"> & { createdAt?: string }): Claim {
    const row: Claim = {
      id: nanoid(12),
      createdAt: c.createdAt || new Date().toISOString(),
      subjectId: c.subjectId,
      predicate: c.predicate,
      objectLabel: c.objectLabel,
      objectId: c.objectId,
      valueDate: c.valueDate,
      polarity: c.polarity,
      sourceId: c.sourceId,
      confidence: c.confidence,
      conflictGroup: c.conflictGroup,
    };
    this.data.claims.push(row);
    this.persist();
    return row;
  }

  getProvenanceForEdge(edgeId: string) {
    return this.data.provenance
      .filter((p) => p.edgeId === edgeId)
      .map((p) => ({
        ...p,
        sourceTitle: this.data.sources.find((s) => s.id === p.sourceId)?.title,
      }));
  }

  getClaimsForNode(nodeId: string) {
    return this.data.claims.filter((c) => c.subjectId === nodeId);
  }

  search(query: string, limit = 20): GraphNode[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const vec = embedText(query);
    const scored = this.data.nodes.map((node) => {
      const lexical =
        node.label.toLowerCase().includes(q) ||
        node.description.toLowerCase().includes(q) ||
        node.aliases.some((a) => a.toLowerCase().includes(q))
          ? 0.55
          : 0;
      const semantic = cosine(vec, node.embedding);
      return { node, score: Math.max(lexical, semantic) };
    });
    return scored
      .filter((s) => s.score >= 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((s) => s.node);
  }

  shortestPath(fromId: string, toId: string): string[] {
    const adj = new Map<string, string[]>();
    for (const e of this.data.edges) {
      if (!adj.has(e.sourceId)) adj.set(e.sourceId, []);
      if (!adj.has(e.targetId)) adj.set(e.targetId, []);
      adj.get(e.sourceId)!.push(e.targetId);
      adj.get(e.targetId)!.push(e.sourceId);
    }
    const queue = [fromId];
    const prev = new Map<string, string | null>([[fromId, null]]);
    while (queue.length) {
      const cur = queue.shift()!;
      if (cur === toId) break;
      for (const n of adj.get(cur) || []) {
        if (!prev.has(n)) {
          prev.set(n, cur);
          queue.push(n);
        }
      }
    }
    if (!prev.has(toId)) return [];
    const path: string[] = [];
    let c: string | null = toId;
    while (c) {
      path.push(c);
      c = prev.get(c) ?? null;
    }
    return path.reverse();
  }

  listSources() {
    return [...this.data.sources].sort((a, b) =>
      b.fetchedAt.localeCompare(a.fetchedAt)
    );
  }

  detectConflicts() {
    const groups = new Map<string, Claim[]>();
    for (const claim of this.data.claims) {
      if (!claim.conflictGroup) continue;
      if (!groups.has(claim.conflictGroup)) groups.set(claim.conflictGroup, []);
      groups.get(claim.conflictGroup)!.push(claim);
    }
    return Array.from(groups.entries()).map(([group, claims]) => ({
      group,
      claims,
    }));
  }

  createSource(input: {
    kind: SourceKind | string;
    title: string;
    uri?: string | null;
    rawText: string;
  }): { sourceId: string; jobId: string } {
    const sourceId = nanoid(12);
    const jobId = nanoid(12);
    const now = new Date().toISOString();
    this.data.sources.push({
      id: sourceId,
      kind: input.kind as SourceKind,
      title: input.title,
      uri: input.uri ?? null,
      rawText: input.rawText,
      fetchedAt: now,
      status: "processing",
    });
    this.data.jobs.push({
      id: jobId,
      sourceId,
      stage: "queued",
      progress: 0,
      error: null,
      createdAt: now,
      finishedAt: null,
    });
    this.persist();
    return { sourceId, jobId };
  }

  getJob(jobId: string) {
    return this.data.jobs.find((j) => j.id === jobId) || null;
  }

  setJobStage(
    jobId: string,
    stage: JobStage,
    progress: number,
    error: string | null = null
  ) {
    const job = this.getJob(jobId);
    if (!job) return;
    job.stage = stage;
    job.progress = progress;
    job.error = error;
    if (stage === "done" || stage === "error") {
      job.finishedAt = new Date().toISOString();
    }
    this.persist();
  }

  updateSource(id: string, patch: Partial<Source>) {
    const s = this.data.sources.find((x) => x.id === id);
    if (!s) return;
    Object.assign(s, patch);
    this.persist();
  }
}

let singleton: Store | null = null;
export function getStore(): Store {
  if (!singleton) singleton = new Store();
  return singleton;
}
