"use client";

import { useEffect, useState } from "react";
import styles from "./intelligence.module.css";

const number = (value) => new Intl.NumberFormat().format(value ?? 0);
const label = (value) => String(value || "other").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const date = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Unavailable";

function Metric({ label: title, value, detail }) {
  return <article className={styles.metric}><span>{title}</span><strong>{value}</strong><small>{detail}</small></article>;
}

function Breakdown({ title, values }) {
  const entries = Object.entries(values || {}).filter(([, value]) => Number(value) > 0).sort((a,b) => b[1]-a[1]);
  const max = Math.max(1, ...entries.map(([, value]) => value));
  return <section className={styles.panel}>
    <div className={styles.panelHeading}><h2>{title}</h2><span>{number(entries.reduce((sum, [, value]) => sum + value, 0))} total</span></div>
    {entries.length ? <div className={styles.breakdown}>{entries.map(([name, value]) => <div className={styles.barRow} key={name}>
      <div><span>{label(name)}</span><b>{number(value)}</b></div>
      <div className={styles.track}><i style={{ width: ((value / max) * 100) + "%" }} /></div>
    </div>)}</div> : <p className={styles.empty}>No records in this category yet.</p>}
  </section>;
}

export default function IntelligenceWorkspace() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  async function load() {
    setStatus("loading");
    setError("");
    try {
      const response = await fetch("/api/intelligence/overview", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not load your intelligence overview.");
      setData(result);
      setStatus("ready");
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setStatus("error");
    }
  }

  useEffect(() => { load(); }, []);

  const tasksConfigured = data?.sources?.tasks === "available";
  const work = data?.work;
  const operations = data?.operations;

  return <main className={styles.page}>
    <header className={styles.top}>
      <a className={styles.brand} href="/"><b>a</b>Aahana <i>Intelligence</i></a>
      <div><span>PRIVATE OWNER OVERVIEW</span><a href="/">Back to Assistant</a></div>
    </header>
    <section className={styles.hero}>
      <div><small>BUSINESS · WORK · OPERATIONS</small><h1>See the <em>whole picture.</em></h1>
        <p>A clear view of your projects, execution and operational flow — grounded in records from your workspace.</p></div>
      <div className={styles.heroMark} aria-hidden="true">✳</div>
    </section>

    {status === "loading" && <section className={styles.state} role="status"><span className={styles.pulse} />Gathering your workspace intelligence…</section>}
    {status === "error" && <section className={styles.state} role="alert"><strong>Overview unavailable</strong><p>{error}</p><button type="button" onClick={load}>Try again</button></section>}

    {status === "ready" && <>
      <div className={styles.sectionTitle}><div><small>YOUR PORTFOLIO</small><h2>Business intelligence</h2></div><span>Updated {date(data.generatedAt)}</span></div>
      <section className={styles.metrics}>
        <Metric label="Total projects" value={number(data.projects.total)} detail="Non-archived projects" />
        <Metric label="Active projects" value={number(data.projects.active)} detail="Marked active in your workspace" />
        <Metric label="Updated this week" value={number(data.projects.recentlyUpdated)} detail="Touched in the last 7 days" />
        <Metric label="Needs attention" value={number(data.projects.stale)} detail="No update in 14+ days" />
      </section>

      <div className={styles.columns}>
        <Breakdown title="Projects by type" values={data.projects.byType} />
        <section className={styles.panel}>
          <div className={styles.panelHeading}><h2>Work intelligence</h2><span>{tasksConfigured ? number(work?.total) + " task records" : "Not connected"}</span></div>
          {tasksConfigured && work ? <>
            <div className={styles.workStats}>
              <div><strong>{number(work.completed)}</strong><span>Completed</span></div>
              <div><strong>{number(work.inProgress)}</strong><span>In progress</span></div>
              <div><strong>{number(work.waiting)}</strong><span>Waiting</span></div>
              <div><strong>{work.completionRate === null ? "—" : work.completionRate + "%"}</strong><span>Completion rate*</span></div>
            </div>
            <p className={styles.note}>*Completed tasks as a share of completed, failed and cancelled tasks.</p>
            <Breakdown title="Work by stream" values={work.byWorkstream} />
          </> : <p className={styles.empty}>Task analytics are not configured for this environment. They are intentionally shown as unavailable, not as zero.</p>}
        </section>
      </div>

      <section className={styles.panel}>
        <div className={styles.panelHeading}><h2>Operations intelligence</h2><span>{tasksConfigured ? "Live task snapshot" : "Awaiting secure task connection"}</span></div>
        {tasksConfigured && operations ? <div className={styles.operations}>
          <Metric label="Queue depth" value={number(operations.queueDepth)} detail="Queued and checkpointed" />
          <Metric label="Owner review" value={number(operations.awaitingOwnerReview)} detail="Waiting for your decision" />
          <Metric label="Active leases" value={number(operations.activeLeases)} detail="Currently held by workers" />
          <Metric label="Expired leases" value={number(operations.expiredLeases)} detail="Claim needs recovery" />
          <Metric label="Blocked" value={number(operations.blocked)} detail="Blocked tasks" />
          <Metric label="Failed" value={number(operations.failed)} detail="Failed tasks" />
        </div> : <p className={styles.empty}>Operations metrics will appear when owner-scoped orchestration analytics are enabled and verified.</p>}
      </section>
      <footer className={styles.foot}>Private to your signed-in account · Source: workspace projects{tasksConfigured ? " and owner-scoped task records" : ""} · No external actions are triggered from this overview.</footer>
    </>}
  </main>;
}
