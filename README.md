# Echo

**A living knowledge graph.** Information becomes a navigable universe of concepts, entities, events, claims, and relationships — not a pile of documents.

Echo is an experimental product for exploring knowledge *spatially*. Sources (URLs, text, papers, repos) are ingested asynchronously; entities and relationships are extracted with full provenance; the graph evolves over time; contradictions are surfaced rather than hidden.

> The graph is the primary interface. AI is an interpreter of the graph — never a free-form chatbot inventing edges.

![Echo concept](docs/assets/concept.svg)

---

## Core ideas

| Principle | Meaning |
|-----------|---------|
| **Spatial knowledge** | Explore concepts as a connected map, not tables of notes |
| **Provenance first** | Every important edge carries source, location, time, confidence, method, evidence |
| **Temporal** | Entities and relationships have valid-time; history is preserved |
| **Entity resolution** | New mentions merge, link, or stay distinct — deliberately |
| **Contradiction as signal** | Conflicting claims are first-class objects, not resolved away |
| **Grounded AI** | Answers only from graph data and evidence, never invented links |

---

## Quick start

### Requirements

- Node.js 18+
- npm 9+

### Install & run

```bash
git clone https://github.com/your-username/echo.git
cd echo
npm run setup    # install deps + seed fusion/ITER demo graph
npm run dev      # API :4000 · UI :5173
```

Open **http://localhost:5173**

### Production-ish local build

```bash
npm run build
npm start        # serves API + built client on :4000
```

---

## What the MVP demonstrates

1. **Immersive force-directed graph** — pan, zoom, select, filter by type / confidence / source / time  
2. **Ingestion pipeline** — paste text or URL → staged job → entities, claims, relationships, embeddings  
3. **Entity resolution** — overlapping mentions strengthen existing nodes instead of blind duplicates  
4. **Provenance inspector** — “Why are these connected?” shows evidence trail  
5. **Temporal filtering** — scrub the graph to a point in time; see when links appeared  
6. **Contradiction / tension** — conflicting date claims rendered as tension edges  
7. **Semantic + lexical search** — conceptual retrieval over node text  
8. **Path finding** — “How are A and B connected?” highlights a meaningful path  
9. **Graph-grounded AI panel** — answers constrained to stored graph evidence  
10. **Seed universe** — nuclear fusion / Tokamak / ITER / delays story from the product brief  

---

## Architecture (summary)

```
┌─────────────┐     REST      ┌──────────────────┐
│  React UI   │◄─────────────►│  Express API     │
│  Force graph│               │  Job queue (mem) │
│  Timeline   │               └────────┬─────────┘
│  AI panel   │                        │
└─────────────┘                        ▼
                              ┌──────────────────┐
                              │  JSON file store           │
                              │  nodes · edges    │
                              │  sources · claims │
                              │  jobs · embeddings│
                              └──────────────────┘
```

- **Frontend:** React + TypeScript + Vite + `react-force-graph-2d`  
- **Backend:** Node + Express + TypeScript + JSON file store  
- **Search:** FTS5 + cosine similarity over lightweight bag-of-words vectors  
- **Pipeline:** parse → normalize → extract → resolve → score → attach provenance → update graph → embed  

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for data model, temporal model, entity resolution, and scaling notes.

---

## Project layout

```
echo/
├── client/          # React visualization + explorer UI
├── server/          # API, pipeline, JSON file store, seed
├── docs/            # Product & technical design
├── data/            # Optional external seed fixtures
└── package.json     # workspace root
```

---

## Publishing on GitHub

1. Create an empty repo on GitHub (no README if you prefer this one).  
2. From this directory:

```bash
git init
git add .
git commit -m "Initial release: Echo living knowledge graph MVP"
git branch -M main
git remote add origin https://github.com/YOUR_USER/echo.git
git push -u origin main
```

Optional: deploy the API to Railway / Render / Fly.io and the static client to Cloudflare Pages or Vercel (point `VITE_API_URL` at your API).

---

## License

MIT — see [LICENSE](LICENSE).

---

## Product stance

Echo is not a chatbot, not a second brain notes app, and not an academic ontology editor.  
It is a **digital observatory** for information that refuses to stay isolated.
