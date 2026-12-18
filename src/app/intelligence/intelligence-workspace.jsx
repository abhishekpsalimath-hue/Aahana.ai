"use client";

import { useMemo, useState } from "react";
import styles from "./intelligence.module.css";
import { buildIntelligenceInsights, calculateBusinessMetrics, calculateWorkMetrics, calculateOperationsMetrics } from "@/lib/intelligence/intelligence-metrics.mjs";

const EMPTY = { business: [], work: [], operations: [] };
const EXAMPLE = {
  business: [
    { period: "Week 1", revenue: 125000, previousRevenue: 112000, cost: 79000, orders: 340, customers: 286 },
    { period: "Week 2", revenue: 138000, previousRevenue: 121000, cost: 85000, orders: 372, customers: 310 },
    { period: "Week 3", revenue: 131000, previousRevenue: 129000, cost: 81000, orders: 351, customers: 298 },
    { period: "Week 4", revenue: 149000, previousRevenue: 135000, cost: 91000, orders: 401, customers: 336 }
  ],
  work: [
    { title: "Launch readiness", status: "completed", estimatedHours: 16, actualHours: 18 },
    { title: "Customer research", status: "completed", estimatedHours: 12, actualHours: 10 },
    { title: "Supplier onboarding", status: "in-progress", estimatedHours: 20, actualHours: 17 },
    { title: "Quality review", status: "open", estimatedHours: 8, actualHours: 3 }
  ],
  operations: [
    { period: "Week 1", unitsProcessed: 1200, unitsDefective: 24, unitsOnTime: 1110, unitsDue: 1200, operatingCost: 18000 },
    { period: "Week 2", unitsProcessed: 1350, unitsDefective: 31, unitsOnTime: 1240, unitsDue: 1350, operatingCost: 19600 },
    { period: "Week 3", unitsProcessed: 1280, unitsDefective: 19, unitsOnTime: 1210, unitsDue: 1280, operatingCost: 18800 }
  ]
};

const DOMAINS = [
  { id: "business", name: "Business", sub: "Growth · Revenue · Customers" },
  { id: "work", name: "Work", sub: "Projects · Teams · Delivery" },
  { id: "operations", name: "Operations", sub: "Quality · Service · Cost" }
];
const money = (value) => value == null ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
const pct = (value) => value == null ? "—" : value + "%";

function Metric({ label, value, note }) {
  return <article className={styles.metric}><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</article>;
}

export default function IntelligenceWorkspace() {
  const [domain, setDomain] = useState("business");
  const [dataset, setDataset] = useState(EXAMPLE);
  const [raw, setRaw] = useState(JSON.stringify(EXAMPLE, null, 2));
  const [showImport, setShowImport] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [serverAnalysis, setServerAnalysis] = useState(null);
  const metrics = useMemo(() => serverAnalysis?.metrics ?? ({
    business: calculateBusinessMetrics(dataset.business),
    work: calculateWorkMetrics(dataset.work),
    operations: calculateOperationsMetrics(dataset.operations)
  }), [dataset, serverAnalysis]);
  const insights = useMemo(() => serverAnalysis?.insights ?? buildIntelligenceInsights(dataset), [dataset, serverAnalysis]);
  const current = metrics[domain];
  const count = dataset[domain].length;

  async function loadData(event) {
    event.preventDefault();
    setAnalyzing(true);
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("The dataset must be a JSON object.");
      for (const key of ["business", "work", "operations"]) {
        if (parsed[key] !== undefined && !Array.isArray(parsed[key])) throw new Error(key + " must be an array.");
      }
      const response = await fetch("/api/intelligence/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(parsed),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Aahana could not validate this dataset.");
      setDataset({ ...EMPTY, ...parsed });
      setServerAnalysis(result);
      setLoaded(true);
      setError("");
      setShowImport(false);
    } catch (problem) {
      setError(problem.message || "Could not read this dataset.");
    } finally {
      setAnalyzing(false);
    }
  }

  function loadExample() {
    setRaw(JSON.stringify(EXAMPLE, null, 2));
    setDataset(EXAMPLE);
    setServerAnalysis(null);
    setLoaded(false);
    setError("");
  }

  const cards = domain === "business" ? [
    ["Revenue", money(current.revenue), "Across supplied records"],
    ["Gross profit", money(current.grossProfit), "Revenue less supplied costs"],
    ["Gross margin", pct(current.grossMarginPct), "Gross profit / revenue"],
    ["Revenue change", pct(current.revenueChangePct), "Against previous period"],
    ["Orders", current.orders.toLocaleString("en-IN"), "Total orders"],
    ["Average order value", money(current.averageOrderValue), "Revenue / orders"]
  ] : domain === "work" ? [
    ["Active items", current.active, "Excludes cancelled items"],
    ["Completed", current.completed, "Marked completed"],
    ["Open", current.open, "Active items not completed"],
    ["Cancelled", current.cancelled, "Excluded from completion rate"],
    ["Overdue", current.overdue, "Active items past due date"],
    ["Completion", pct(current.completionPct), "Completed / active items"],
    ["Hours variance", current.hoursVariance == null ? "—" : current.hoursVariance + "h", "Actual minus estimated"]
  ] : [
    ["Units processed", current.unitsProcessed.toLocaleString("en-IN"), "Total throughput"],
    ["Defect rate", pct(current.defectRatePct), "Defective / processed"],
    ["On-time rate", pct(current.onTimeRatePct), "On-time / due"],
    ["Operating cost", money(current.operatingCost), "Across supplied records"],
    ["Cost per unit", money(current.costPerUnit), "Operating cost / units"],
    ["Defective units", current.unitsDefective.toLocaleString("en-IN"), "Quality exceptions"]
  ];

  return <main className={styles.page}>
    <div className={styles.shell}>
      <a className={styles.back} href="/">← Back to Aahana</a>
      <header className={styles.hero}>
        <div className={styles.eyebrow}>AAHANA INTELLIGENCE</div>
        <h1>See the whole picture.<br/><em>Know what to do next.</em></h1>
        <p>One intelligence layer across your business, your work and your operations.</p>
        <div className={styles.actions}>
          <button type="button" aria-expanded={showImport} aria-controls="intelligence-import-panel" onClick={() => setShowImport((value) => !value)}>Load your dataset</button>
          <button type="button" className={styles.secondary} onClick={loadExample}>View sample dashboard</button>
        </div>
      </header>

      <section className={styles.domains} aria-label="Intelligence domains">
        {DOMAINS.map((item) => <button key={item.id} type="button" className={domain === item.id ? styles.activeDomain : ""} aria-pressed={domain === item.id} onClick={() => setDomain(item.id)}>
          <span>{item.name}</span><small>{item.sub}</small><b>↗</b>
        </button>)}
      </section>

      {showImport && <section id="intelligence-import-panel" className={styles.importPanel} aria-labelledby="intelligence-import-title">
        <div><span className={styles.eyebrow}>DATA WORKSPACE</span><h2 id="intelligence-import-title">Bring your own data</h2><p>Paste a JSON dataset. It is sent to Aahana’s authenticated analysis endpoint for validation; this release does not save records to a database.</p></div>
        <form onSubmit={loadData}>
          <textarea value={raw} onChange={(event) => setRaw(event.target.value)} spellCheck="false" aria-label="JSON dataset"/>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <button type="submit" disabled={analyzing} aria-busy={analyzing}>{analyzing ? "Validating securely…" : "Analyze dataset"}</button>
        </form>
      </section>}

      <section className={styles.sectionHead}>
        <div><span className={styles.eyebrow}>{DOMAINS.find((item) => item.id === domain).sub}</span><h2>{DOMAINS.find((item) => item.id === domain).name} intelligence</h2></div>
        <span className={styles.dataState}>{loaded ? "Your session data" : "Illustrative sample data"} · {count} records</span>
      </section>

      {count === 0 ? <section className={styles.empty}><h3>No {domain} data loaded</h3><p>Load a dataset containing a {domain} array to calculate metrics and generate insights.</p><button type="button" onClick={() => setShowImport(true)}>Load data</button></section> :
        <section className={styles.metrics}>{cards.map(([label, value, note]) => <Metric key={label} label={label} value={value} note={note}/>)}</section>}

      <section className={styles.insightPanel}>
        <div className={styles.sectionHead}><div><span className={styles.eyebrow}>SIGNALS WITH EVIDENCE</span><h2>What needs attention</h2></div><span className={styles.dataState}>{insights.filter((item) => item.domain === domain).length} signals</span></div>
        {insights.filter((item) => item.domain === domain).length === 0 ? <p className={styles.emptyText}>No rule-based signals for this domain yet. More data and additional signal rules will improve coverage.</p> :
          insights.filter((item) => item.domain === domain).map((item) => <article className={styles.insight} key={item.id}>
            <span className={item.severity === "warning" ? styles.warning : styles.positive}>{item.severity === "warning" ? "Attention" : "Positive"}</span>
            <div><h3>{item.title}</h3><p>{item.detail}</p><small>Evidence: {Object.entries(item.evidence).map(([key, value]) => key + " " + value).join(" · ")}</small></div>
          </article>)}
      </section>
      <footer className={styles.footer}>Aahana Intelligence · Calculations are based only on the records supplied. Insights are indicators, not autonomous decisions.</footer>
    </div>
  </main>;
}
