# Implementation milestones

## M0 — Foundation (done in this repo)

- Objective: runnable monorepo with seeded fusion graph and immersive UI  
- Components: SQLite schema, Express API, React force graph, seed script  
- Behavior: open app → explore ITER universe → inspect provenance  

## M1 — Ingestion loop (done)

- Objective: user text/URL → staged job → graph mutation  
- Entity resolution via exact / alias / embedding thresholds  
- Provenance rows on new edges  

## M2 — Temporal + tension (done)

- Timeline filter on valid-time  
- Conflict groups and `contradicts` edges  

## M3 — Graph interpreter (done)

- Grounded Q&A without invented edges  
- Path highlighting  

## M4 — Production hardening (next)

- Auth / multi-tenant graphs  
- Postgres + Redis workers  
- Real embeddings (OpenAI / local model)  
- PDF / YouTube connectors  
- Snapshot export & graph diff  

## M5 — Collaboration

- Shared universes, permissions, browser capture extension  
