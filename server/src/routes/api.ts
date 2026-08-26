import { Router } from "express";
import { z } from "zod";
import { getStore } from "../db/store.js";
import { GraphService } from "../services/graph.js";
import { IngestionPipeline } from "../pipeline/ingest.js";
import { answerFromGraph } from "../services/ai.js";

export function createApiRouter(): Router {
  const router = Router();
  const store = getStore();
  const graph = new GraphService(store);
  const pipeline = new IngestionPipeline(store);

  router.get("/health", (_req, res) => {
    res.json({ ok: true, service: "echo", ts: new Date().toISOString() });
  });

  router.get("/graph", (req, res) => {
    const asOf = typeof req.query.asOf === "string" ? req.query.asOf : null;
    res.json(graph.getSnapshot(asOf));
  });

  router.get("/nodes/:id", (req, res) => {
    const node = graph.getNode(req.params.id);
    if (!node) return res.status(404).json({ error: "not found" });
    const claims = graph.getClaimsForNode(node.id);
    res.json({ node, claims });
  });

  router.get("/edges/:id/provenance", (req, res) => {
    res.json({ provenance: graph.getProvenanceForEdge(req.params.id) });
  });

  router.get("/search", (req, res) => {
    res.json({ results: graph.search(String(req.query.q || "")) });
  });

  router.get("/path", (req, res) => {
    const from = String(req.query.from || "");
    const to = String(req.query.to || "");
    if (!from || !to) return res.status(400).json({ error: "from and to required" });
    res.json({ path: graph.shortestPath(from, to) });
  });

  router.get("/sources", (_req, res) => {
    res.json({ sources: graph.listSources() });
  });

  router.get("/conflicts", (_req, res) => {
    res.json({ conflicts: graph.detectConflicts() });
  });

  router.get("/jobs/:id", (req, res) => {
    const job = pipeline.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: "not found" });
    res.json(job);
  });

  const ingestSchema = z.object({
    kind: z.enum(["text", "url", "pdf", "video", "repo"]).default("text"),
    title: z.string().min(1).max(200),
    uri: z.string().url().optional().nullable(),
    text: z.string().min(1).max(100000).optional(),
  });

  router.post("/ingest", (req, res) => {
    const parsed = ingestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }
    const { kind, title, uri, text } = parsed.data;
    if (kind === "text" && !text) {
      return res.status(400).json({ error: "text required for kind=text" });
    }
    const { sourceId, jobId } = pipeline.createSource({
      kind,
      title,
      uri: uri ?? null,
      rawText: text || "",
    });
    res.status(202).json({ sourceId, jobId });
  });

  router.post("/ai/ask", (req, res) => {
    const question = String(req.body?.question || "").trim();
    if (!question) return res.status(400).json({ error: "question required" });
    res.json(answerFromGraph(graph, question));
  });

  return router;
}
