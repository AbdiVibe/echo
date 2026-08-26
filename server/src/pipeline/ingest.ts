import type { NodeType } from "../types/index.js";
import { getStore, type Store } from "../db/store.js";

const LEXICON: { pattern: RegExp; label: string; type: NodeType }[] = [
  { pattern: /\bnuclear fusion\b/gi, label: "Nuclear Fusion", type: "concept" },
  { pattern: /\bfusion energy\b/gi, label: "Fusion Energy", type: "concept" },
  { pattern: /\btokamak\b/gi, label: "Tokamak", type: "technology" },
  { pattern: /\bITER\b/g, label: "ITER", type: "organization" },
  { pattern: /\bplasma physics\b/gi, label: "Plasma Physics", type: "concept" },
  { pattern: /\bmagnetic confinement\b/gi, label: "Magnetic Confinement", type: "technology" },
  { pattern: /\bsuperconducting magnets?\b/gi, label: "Superconducting Magnets", type: "technology" },
  { pattern: /\bfusion materials?\b/gi, label: "Fusion Materials", type: "concept" },
  { pattern: /\benergy policy\b/gi, label: "Energy Policy", type: "concept" },
  { pattern: /\bconstruction delay\b/gi, label: "Construction Delay", type: "event" },
  { pattern: /\bquantum computing\b/gi, label: "Quantum Computing", type: "technology" },
  { pattern: /\bcryptography\b/gi, label: "Cryptography", type: "concept" },
  { pattern: /\brenewable energy\b/gi, label: "Renewable Energy", type: "concept" },
  { pattern: /\blithium-?ion\b/gi, label: "Lithium-Ion", type: "technology" },
  { pattern: /\bbatter(?:y|ies)\b/gi, label: "Batteries", type: "technology" },
  { pattern: /\bgrid storage\b/gi, label: "Grid Storage", type: "concept" },
  { pattern: /\bpumped hydro\b/gi, label: "Pumped Hydro", type: "technology" },
  { pattern: /\bsolid-state batter(?:y|ies)\b/gi, label: "Solid-State Batteries", type: "technology" },
];

const RELATION_HINTS: { left: string; right: string; predicate: string }[] = [
  { left: "Nuclear Fusion", right: "Tokamak", predicate: "realized_via" },
  { left: "Tokamak", right: "ITER", predicate: "exemplified_by" },
  { left: "Nuclear Fusion", right: "Plasma Physics", predicate: "depends_on" },
  { left: "Tokamak", right: "Magnetic Confinement", predicate: "uses" },
  { left: "Magnetic Confinement", right: "Superconducting Magnets", predicate: "requires" },
  { left: "ITER", right: "Fusion Materials", predicate: "researches" },
  { left: "Nuclear Fusion", right: "Energy Policy", predicate: "influences" },
  { left: "ITER", right: "Construction Delay", predicate: "experienced" },
  { left: "Quantum Computing", right: "Cryptography", predicate: "impacts" },
  { left: "Renewable Energy", right: "Batteries", predicate: "uses" },
  { left: "Batteries", right: "Lithium-Ion", predicate: "includes" },
  { left: "Renewable Energy", right: "Grid Storage", predicate: "requires" },
  { left: "Grid Storage", right: "Pumped Hydro", predicate: "includes" },
  { left: "Batteries", right: "Solid-State Batteries", predicate: "evolves_toward" },
];

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export class IngestionPipeline {
  private store: Store;
  private running = new Set<string>();

  constructor(store?: Store) {
    this.store = store || getStore();
  }

  createSource(input: {
    kind: string;
    title: string;
    uri?: string | null;
    rawText: string;
  }) {
    const ids = this.store.createSource(input);
    void this.runJob(ids.jobId, ids.sourceId);
    return ids;
  }

  getJob(jobId: string) {
    return this.store.getJob(jobId);
  }

  private async runJob(jobId: string, sourceId: string) {
    if (this.running.has(jobId)) return;
    this.running.add(jobId);
    try {
      const source = this.store.data.sources.find((s) => s.id === sourceId);
      if (!source) throw new Error("source missing");

      let text = source.rawText;

      this.store.setJobStage(jobId, "parse", 0.1);
      await sleep(120);
      if (source.uri && !text) {
        try {
          const res = await fetch(source.uri, {
            headers: { "User-Agent": "EchoKnowledgeGraph/1.0" },
          });
          const html = await res.text();
          text = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .slice(0, 20000);
          this.store.updateSource(sourceId, { rawText: text });
        } catch {
          /* keep text */
        }
      }

      this.store.setJobStage(jobId, "normalize", 0.2);
      await sleep(80);
      text = text.replace(/\s+/g, " ").trim();

      this.store.setJobStage(jobId, "extract", 0.35);
      await sleep(100);
      const mentions: { label: string; type: NodeType; excerpt: string }[] = [];
      for (const entry of LEXICON) {
        entry.pattern.lastIndex = 0;
        if (entry.pattern.test(text)) {
          const idx = text.toLowerCase().indexOf(entry.label.toLowerCase());
          const start = Math.max(0, idx - 40);
          mentions.push({
            label: entry.label,
            type: entry.type,
            excerpt: text.slice(start, start + 160),
          });
        }
      }
      const proper = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b/g) || [];
      for (const p of proper.slice(0, 8)) {
        if (mentions.some((m) => m.label === p) || p.length < 4) continue;
        mentions.push({ label: p, type: "entity", excerpt: p });
      }

      this.store.setJobStage(jobId, "resolve", 0.5);
      await sleep(80);
      const resolved = new Map<string, string>();
      for (const m of mentions) {
        const { node } = this.store.resolveEntity(m.label, m.type, m.excerpt);
        resolved.set(m.label, node.id);
      }

      this.store.setJobStage(jobId, "score", 0.65);
      await sleep(60);
      this.store.setJobStage(jobId, "provenance", 0.75);

      for (const hint of RELATION_HINTS) {
        if (resolved.has(hint.left) && resolved.has(hint.right)) {
          const edge = this.store.ensureEdge({
            sourceId: resolved.get(hint.left)!,
            targetId: resolved.get(hint.right)!,
            predicate: hint.predicate,
            confidence: 0.72,
          });
          this.store.addProvenance({
            edgeId: edge.id,
            claimId: null,
            sourceId,
            location: "body",
            excerpt: `${hint.left} … ${hint.right}`,
            method: "rule",
            confidence: 0.72,
          });
        }
      }

      const dateMatches = [...text.matchAll(/\b(ITER)[^.]*?\b((?:19|20)\d{2})\b/gi)];
      for (const m of dateMatches) {
        const year = m[2];
        if (!resolved.has("ITER")) continue;
        const subjectId = resolved.get("ITER")!;
        const group = "delay-year-ITER";
        const claim = this.store.addClaim({
          subjectId,
          predicate: "scheduled_or_delayed_around",
          objectLabel: year,
          objectId: null,
          valueDate: `${year}-01-01`,
          polarity: 1,
          sourceId,
          confidence: 0.6,
          conflictGroup: group,
        });

        const siblings = this.store.data.claims.filter(
          (c) => c.conflictGroup === group && c.id !== claim.id
        );
        for (const sib of siblings) {
          if (sib.valueDate && claim.valueDate && sib.valueDate !== claim.valueDate) {
            const a = this.store.upsertNode({
              label: `Claim: ITER ~ ${year}`,
              type: "claim",
              description: "Temporal claim extracted from source",
            });
            const bYear = sib.valueDate.slice(0, 4);
            const b = this.store.upsertNode({
              label: `Claim: ITER ~ ${bYear}`,
              type: "claim",
              description: "Competing temporal claim",
            });
            const edge = this.store.ensureEdge({
              sourceId: a.id,
              targetId: b.id,
              predicate: "contradicts",
              confidence: 0.8,
              isConflict: true,
            });
            this.store.addProvenance({
              edgeId: edge.id,
              claimId: claim.id,
              sourceId,
              location: "claim-compare",
              excerpt: `Conflicting years ${year} vs ${bYear}`,
              method: "conflict-detector",
              confidence: 0.8,
            });
            this.store.ensureEdge({
              sourceId: subjectId,
              targetId: a.id,
              predicate: "has_claim",
              confidence: 0.7,
            });
          }
        }
      }

      this.store.setJobStage(jobId, "commit", 0.88);
      await sleep(40);
      this.store.updateSource(sourceId, { status: "ready" });
      this.store.setJobStage(jobId, "embed", 0.95);
      await sleep(40);
      this.store.setJobStage(jobId, "done", 1);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.store.setJobStage(jobId, "error", 1, message);
      this.store.updateSource(sourceId, { status: "error" });
    } finally {
      this.running.delete(jobId);
    }
  }
}
