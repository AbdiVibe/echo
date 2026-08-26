import type { NodeType } from "../types/index.js";
import { getStore, type Store } from "../db/store.js";

/** Thin facade so routes/pipeline keep a GraphService API. */
export class GraphService {
  private store: Store;
  constructor(store?: Store) {
    this.store = store || getStore();
  }

  getSnapshot(asOf?: string | null) {
    return this.store.getSnapshot(asOf);
  }
  getNode(id: string) {
    return this.store.getNode(id);
  }
  upsertNode(input: Parameters<Store["upsertNode"]>[0]) {
    return this.store.upsertNode(input);
  }
  findByLabel(label: string) {
    return this.store.findByLabel(label);
  }
  resolveEntity(label: string, type: NodeType, description = "") {
    return this.store.resolveEntity(label, type, description);
  }
  ensureEdge(input: Parameters<Store["ensureEdge"]>[0]) {
    return this.store.ensureEdge(input);
  }
  addProvenance(p: Parameters<Store["addProvenance"]>[0]) {
    return this.store.addProvenance(p);
  }
  addClaim(c: Parameters<Store["addClaim"]>[0]) {
    return this.store.addClaim(c);
  }
  getProvenanceForEdge(edgeId: string) {
    return this.store.getProvenanceForEdge(edgeId);
  }
  getClaimsForNode(nodeId: string) {
    return this.store.getClaimsForNode(nodeId);
  }
  search(query: string, limit = 20) {
    return this.store.search(query, limit);
  }
  shortestPath(fromId: string, toId: string) {
    return this.store.shortestPath(fromId, toId);
  }
  listSources() {
    return this.store.listSources();
  }
  detectConflicts() {
    return this.store.detectConflicts();
  }
}
