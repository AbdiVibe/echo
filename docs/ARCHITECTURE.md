# Echo Architecture

## 1. Product vision

Echo turns heterogeneous sources into a **continuously evolving spatial knowledge graph**. The primary interaction is exploration of a living map — not chat, not document search, not note folders.

## 2. Core user journey

1. User lands in an empty or seeded universe (dark observatory canvas).
2. User submits a source (text, URL, paste).
3. A background job runs the ingestion pipeline; the UI shows stage progress.
4. Nodes and edges materialize / strengthen with animation.
5. User selects a node → contextual panel (types, claims, provenance).
6. User asks “How are A and B connected?” → path highlight.
7. User scrubs the timeline → graph filters to valid-at-time snapshot.
8. User opens tension view → contradictory claims visible.
9. AI panel answers only using retrieved graph evidence.

## 3. System architecture

**MVP stack (this repo)**

| Layer | Choice | Rationale |
|-------|--------|-----------|
| UI | React + Vite + TS | Fast iteration, strong typing |
| Graph viz | react-force-graph-2d (Canvas) | Performant 2D force layout without WebGL complexity for MVP |
| API | Express + TS | Simple, explicit REST surface |
| Store | JSON file store (MVP; swap for SQLite/Postgres in production) | Zero-ops, file-backed, FTS5, good for single-node MVP |
| Queue | In-process async jobs | Sufficient for demo; swap for BullMQ/Redis later |
| Vectors | Local bag-of-words + cosine | No external embedding API required to run |

**Production evolution**

- PostgreSQL for multi-tenant transactional data  
- Neo4j / FalkorDB / Apache AGE for heavy graph traversals  
- pgvector or Qdrant for embeddings  
- S3-compatible object storage for PDFs / binaries  
- Redis + workers for the pipeline  
- Optional GraphQL federation for clients  

## 4. Data model

### Source

- `id`, `kind` (text|url|pdf|video|repo), `title`, `uri`, `raw_text`, `fetched_at`, `status`

### Node (entity / concept / event / claim-anchor)

- `id`, `label`, `type`, `description`, `aliases` (JSON), `embedding` (JSON vector),  
  `valid_from`, `valid_to` (nullable), `created_at`, `updated_at`, `meta` (JSON)

### Edge (relationship)

- `id`, `source_id`, `target_id`, `predicate`,  
  `confidence`, `valid_from`, `valid_to`,  
  `is_conflict` (bool), `created_at`

### Provenance

- `id`, `edge_id` (or `claim_id`), `source_id`,  
  `location` (char offsets / section), `excerpt`,  
  `method` (rule|llm|user), `confidence`, `extracted_at`

### Claim

- `id`, `subject_id`, `predicate`, `object_label` / `object_id`,  
  `value_date` (optional structured), `polarity`,  
  `source_id`, `confidence`, `conflict_group`

### Job

- `id`, `source_id`, `stage`, `progress`, `error`, `created_at`, `finished_at`

## 5. Graph model

Typed property graph:

- Node types: `concept`, `entity`, `person`, `organization`, `technology`, `location`, `event`, `claim`
- Edge predicates: free-ish vocabulary with common ones (`related_to`, `part_of`, `uses`, `located_in`, `occurred_at`, `acquired`, `delayed_by`, `contradicts`, …)
- Conflict edges: `contradicts` / `tension` between claim nodes or between competing fact edges

## 6. Temporal model

Bi-temporal lite for MVP:

- **Valid time:** `valid_from` / `valid_to` on nodes and edges (when the fact was true in the world, if known)
- **Transaction time:** `created_at` / `updated_at` (when Echo learned it)

Timeline UI filters edges/nodes where  
`valid_from <= T AND (valid_to IS NULL OR valid_to > T)`.  
If valid times unknown, fall back to `created_at <= T`.

## 7. Ingestion architecture

Stages (each job advances monotonically):

1. **Ingest** — accept payload, persist Source  
2. **Parse** — extract plain text (URL fetch, PDF stub, etc.)  
3. **Normalize** — whitespace, language heuristics  
4. **Extract** — entities, claims, candidate relations (rules + optional LLM)  
5. **Resolve** — match against existing nodes (exact / alias / embedding)  
6. **Score** — confidence from method + evidence strength  
7. **Provenance** — attach source spans  
8. **Commit** — upsert nodes/edges/claims in a transaction  
9. **Embed** — update vectors + FTS  
10. **Notify** — job complete; client refetches graph  

Scaling: stage workers pull from a durable queue; Commit is the only writer to the graph store with optimistic checks on entity IDs.

## 8. Entity resolution strategy

For each extracted mention:

1. Exact label match (case-fold)  
2. Alias match  
3. High cosine similarity on embeddings (threshold ~0.86)  
4. Otherwise create new node; optional `related_to` if mid similarity (0.7–0.86)

Merge strengthens confidence and appends provenance; never silently deletes competing claims.

## 9. Provenance model

Every edge and claim should answer:

> Why does Echo believe this?

Stored fields: source, location, timestamp, confidence, method, supporting excerpt.  
UI inspector loads provenance rows for the selected edge.

## 10. AI / RAG

Retrieval:

1. Parse user question for node mentions / intent  
2. Semantic search over nodes + FTS  
3. Optional k-hop neighborhood or shortest path  
4. Compose grounded prompt / local template answer  

Policy: **no invented edges**. If evidence is missing, say so.

## 11. Visualization architecture

- Canvas force graph for main universe  
- Layer filters (type, confidence, source, time)  
- Selection → docked inspector (does not navigate away)  
- Path mode: temporary highlight set  
- Tension mode: emphasize `is_conflict` edges  
- Motion: node spawn / edge strength pulses on job completion  

## 12. MVP boundary

In scope: text/URL ingest, resolution, provenance, temporal filter, search, path, contradictions, grounded AI panel, fusion seed.  

Out of scope for v1: multi-user auth, real PDF OCR, YouTube transcripts, browser extension, collaborative editing, distributed workers.

## 13. Technical risks

| Risk | Mitigation |
|------|------------|
| Extraction quality | Hybrid rules + optional LLM; always show confidence |
| Duplicate explosion | Aggressive resolution thresholds + alias table |
| Graph clutter | Clustering / confidence floor / type filters |
| Temporal incompleteness | Fallback to transaction time; UI honesty |
| SQLite write contention | Single writer connection; queue commits |

## 14. Scaling strategy

1. Single SQLite node (this MVP)  
2. Postgres + Redis workers + object storage  
3. Graph DB for multi-hop analytics  
4. Vector DB for large corpora  
5. Per-tenant graph partitions / snapshots  

Horizontal scale the **pipeline**, not the interactive graph query path, until query latency forces a graph engine.
