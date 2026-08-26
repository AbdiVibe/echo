export type NodeType =
  | "concept"
  | "entity"
  | "person"
  | "organization"
  | "technology"
  | "location"
  | "event"
  | "claim";

export type SourceKind = "text" | "url" | "pdf" | "video" | "repo" | "seed";

export type JobStage =
  | "queued"
  | "parse"
  | "normalize"
  | "extract"
  | "resolve"
  | "score"
  | "provenance"
  | "commit"
  | "embed"
  | "done"
  | "error";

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
}

export interface Claim {
  id: string;
  subjectId: string;
  predicate: string;
  objectLabel: string;
  objectId: string | null;
  valueDate: string | null;
  polarity: number;
  sourceId: string;
  confidence: number;
  conflictGroup: string | null;
  createdAt: string;
}

export interface Source {
  id: string;
  kind: SourceKind;
  title: string;
  uri: string | null;
  rawText: string;
  fetchedAt: string;
  status: string;
}

export interface Job {
  id: string;
  sourceId: string;
  stage: JobStage;
  progress: number;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface GraphSnapshot {
  nodes: GraphNode[];
  edges: GraphEdge[];
  asOf: string | null;
}
