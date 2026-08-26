const MARKS = [
  { label: "All time", value: null },
  { label: "2015", value: "2015-12-31T23:59:59.000Z" },
  { label: "2018", value: "2018-12-31T23:59:59.000Z" },
  { label: "2020", value: "2020-12-31T23:59:59.000Z" },
  { label: "2022", value: "2022-12-31T23:59:59.000Z" },
  { label: "2024", value: "2024-12-31T23:59:59.000Z" },
  { label: "Now", value: new Date().toISOString() },
];

export function Timeline({
  asOf,
  onChange,
}: {
  asOf: string | null;
  onChange: (v: string | null) => void;
}) {
  const idx = Math.max(
    0,
    MARKS.findIndex((m) => m.value === asOf)
  );

  return (
    <div style={{ marginTop: 18 }}>
      <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
        Temporal filter
      </div>
      <input
        type="range"
        min={0}
        max={MARKS.length - 1}
        step={1}
        value={idx === -1 ? 0 : idx}
        onChange={(e) => onChange(MARKS[Number(e.target.value)].value)}
      />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 10,
          color: "var(--muted)",
          marginTop: 4,
        }}
      >
        <span>past</span>
        <span className="mono" style={{ color: "var(--accent)" }}>
          {MARKS[idx === -1 ? 0 : idx].label}
        </span>
        <span>present</span>
      </div>
      <p className="muted" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.4 }}>
        Shows nodes and edges valid at the selected time (valid-time with transaction-time
        fallback).
      </p>
    </div>
  );
}
