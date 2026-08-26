import { getStore } from "./db/store.js";
import { nanoid } from "nanoid";

function main() {
  const store = getStore();
  store.reset();

  const s1 = nanoid(12);
  const s2 = nanoid(12);
  const s3 = nanoid(12);

  store.data.sources.push(
    {
      id: s1,
      kind: "seed",
      title: "Primer: Nuclear Fusion Pathways",
      uri: null,
      rawText:
        "Nuclear fusion research centers on tokamak devices. ITER is the flagship international tokamak. Plasma physics and magnetic confinement with superconducting magnets are essential. Fusion materials and energy policy shape deployment.",
      fetchedAt: "2018-06-01T00:00:00.000Z",
      status: "ready",
    },
    {
      id: s2,
      kind: "seed",
      title: "Research paper notes: ITER engineering",
      uri: null,
      rawText:
        "ITER extends tokamak magnetic confinement at unprecedented scale. Superconducting magnets and fusion materials are critical work packages. Plasma physics models guide operational scenarios.",
      fetchedAt: "2020-03-15T00:00:00.000Z",
      status: "ready",
    },
    {
      id: s3,
      kind: "seed",
      title: "News: ITER construction delays",
      uri: null,
      rawText:
        "Reports discuss ITER construction delay. Some coverage references schedule pressure around 2025 while earlier communications implied milestones nearer 2019. Energy policy debates intensify as timelines slip.",
      fetchedAt: "2024-11-01T00:00:00.000Z",
      status: "ready",
    }
  );

  const defs = [
    ["Nuclear Fusion", "concept", "Process of combining light nuclei to release energy.", "2010-01-01"],
    ["Tokamak", "technology", "Toroidal magnetic confinement device for fusion plasma.", "2010-01-01"],
    ["ITER", "organization", "International Thermonuclear Experimental Reactor project.", "2010-01-01"],
    ["Plasma Physics", "concept", "Study of ionized gas behavior relevant to fusion.", "2010-01-01"],
    ["Magnetic Confinement", "technology", "Approach using magnetic fields to contain plasma.", "2010-01-01"],
    ["Superconducting Magnets", "technology", "High-field magnets used in modern tokamaks.", "2012-01-01"],
    ["Fusion Materials", "concept", "Materials that must withstand neutron flux and heat.", "2012-01-01"],
    ["Energy Policy", "concept", "Regulatory and funding frameworks for energy systems.", "2010-01-01"],
    ["Construction Delay", "event", "Schedule slip in large fusion infrastructure projects.", "2019-01-01"],
    ["Claim: ITER ~ 2019", "claim", "Temporal claim associating ITER milestones with 2019.", "2019-01-01"],
    ["Claim: ITER ~ 2025", "claim", "Competing temporal claim associating ITER with 2025.", "2024-01-01"],
  ] as const;

  const idByLabel = new Map<string, string>();
  for (const [label, type, description, validFrom] of defs) {
    const node = store.upsertNode({
      label,
      type: type as any,
      description,
      validFrom,
      createdAt: `${validFrom}T00:00:00.000Z`,
    });
    idByLabel.set(label, node.id);
  }

  const edges = [
    ["Nuclear Fusion", "Tokamak", "realized_via", 0.9, "2018-06-01", false, s1, "Nuclear fusion research centers on tokamak devices."],
    ["Tokamak", "ITER", "exemplified_by", 0.92, "2018-06-01", false, s1, "ITER is the flagship international tokamak."],
    ["Nuclear Fusion", "Plasma Physics", "depends_on", 0.88, "2018-06-01", false, s1, "Plasma physics … are essential."],
    ["Tokamak", "Magnetic Confinement", "uses", 0.91, "2018-06-01", false, s1, "magnetic confinement with superconducting magnets"],
    ["Magnetic Confinement", "Superconducting Magnets", "requires", 0.87, "2020-03-15", false, s2, "Superconducting magnets … are critical work packages."],
    ["ITER", "Fusion Materials", "researches", 0.84, "2020-03-15", false, s2, "fusion materials are critical work packages"],
    ["Nuclear Fusion", "Energy Policy", "influences", 0.7, "2018-06-01", false, s1, "Fusion materials and energy policy shape deployment."],
    ["ITER", "Construction Delay", "experienced", 0.8, "2024-11-01", false, s3, "Reports discuss ITER construction delay."],
    ["Construction Delay", "Energy Policy", "affects", 0.65, "2024-11-01", false, s3, "Energy policy debates intensify as timelines slip."],
    ["ITER", "Claim: ITER ~ 2019", "has_claim", 0.6, "2024-11-01", false, s3, "milestones nearer 2019"],
    ["ITER", "Claim: ITER ~ 2025", "has_claim", 0.6, "2024-11-01", false, s3, "schedule pressure around 2025"],
    ["Claim: ITER ~ 2019", "Claim: ITER ~ 2025", "contradicts", 0.85, "2024-11-01", true, s3, "Conflicting implied years 2019 vs 2025"],
  ] as const;

  for (const [from, to, predicate, conf, fromDate, conflict, sourceId, excerpt] of edges) {
    const edge = store.ensureEdge({
      sourceId: idByLabel.get(from)!,
      targetId: idByLabel.get(to)!,
      predicate,
      confidence: conf,
      validFrom: fromDate,
      isConflict: conflict,
      createdAt: `${fromDate}T12:00:00.000Z`,
    });
    store.addProvenance({
      edgeId: edge.id,
      claimId: null,
      sourceId,
      location: "seed-body",
      excerpt,
      method: "seed",
      confidence: conf,
      extractedAt: `${fromDate}T12:00:00.000Z`,
    });
  }

  store.addClaim({
    subjectId: idByLabel.get("ITER")!,
    predicate: "scheduled_or_delayed_around",
    objectLabel: "2019",
    objectId: null,
    valueDate: "2019-01-01",
    polarity: 1,
    sourceId: s3,
    confidence: 0.55,
    conflictGroup: "delay-year-ITER",
  });
  store.addClaim({
    subjectId: idByLabel.get("ITER")!,
    predicate: "scheduled_or_delayed_around",
    objectLabel: "2025",
    objectId: null,
    valueDate: "2025-01-01",
    polarity: 1,
    sourceId: s3,
    confidence: 0.62,
    conflictGroup: "delay-year-ITER",
  });

  store.persist();
  console.log("Seeded Echo demo graph (fusion / ITER universe).");
  console.log(`Nodes: ${store.data.nodes.length}, edges: ${store.data.edges.length}`);
}

main();
