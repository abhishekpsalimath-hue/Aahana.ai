"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./intelligence.module.css";

function number(value) {
  return new Intl.NumberFormat().format(Number.isFinite(value) ? value : 0);
}
function duration(value) {
  if (!Number.isFinite(value)) return "Not available";
  const minutes = Math.round(value / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hr`;
  return `${Math.round(hours / 24)} days`;
}
function Metric({ label, value, detail }) {
  return <article className={styles.metric}><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}
function Breakdown({ title, values }) {
  const entries = Object.entries(values || {});
  return <section className={styles.panel}><h2>{title}</h2>{entries.length ? <ul>{entries.map(([key, value]) => <li key={key}><span>{key.replaceAll("-", " ")}</span><b>{number(value)}</b></li>)}</ul> : <p className={styles.muted}>No records yet.</p>}</section>;
}

export default function IntelligencePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/intelligence/overview", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || (response.status === 401 ? "Sign in to view your private intelligence overview." : "Could not load your overview."));
      setData(result);
    } catch (err) { setError(err.message || "Could not load your overview."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return <main className={styles.page} aria-busy={loading}>
    <header className={styles.header}>
      <a className={styles.back} href="/">← Workspace</a>
      <div><p className={styles.eyebrow}>AAHANA INTELLIGENCE</p><h1>Your operating picture</h1><p className={styles.subtitle}>A private, evidence-led view across your projects, work and operations.</p></div>
      <button className={styles.refresh} onClick={load} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</button>
    </header>
    {loading && !data ? <div className={styles.state} role="status" aria-live="polite">Gathering your workspace signals…</div> : error ? <div className={styles.state} role="alert" aria-live="assertive"><strong>Overview unavailable</strong><p>{error}</p><button onClick={load}>Try again</button></div> : data && <>
      <p className={styles.generated}>Updated {new Date(data.generatedAt).toLocaleString()} · Private to your account</p>
      <section className={styles.section}><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>01 / BUSINESS INTELLIGENCE</p><h2>Project portfolio</h2></div><span>{number(data.projects.total)} projects</span></div>
        <div className={styles.metrics}><Metric label="Total projects" value={number(data.projects.total)} /><Metric label="Active" value={number(data.projects.active)} /><Metric label="Updated this week" value={number(data.projects.recentlyUpdated)} /><Metric label="Stale · 14+ days" value={number(data.projects.stale)} /></div>
        <Breakdown title="Projects by type" values={data.projects.byType} />
      </section>
      <section className={styles.section}><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>02 / WORK INTELLIGENCE</p><h2>Execution pulse</h2></div><span>{data.work ? `${number(data.work.total)} task records` : "Not connected"}</span></div>
        {data.work ? <><div className={styles.metrics}><Metric label="Completed" value={number(data.work.completed)} detail={data.work.completionRate == null ? "No terminal tasks" : `${data.work.completionRate}% of terminal tasks`} /><Metric label="In progress" value={number(data.work.inProgress)} /><Metric label="Waiting" value={number(data.work.waiting)} /><Metric label="Blocked / failed" value={number(data.work.blockedOrFailed)} /></div><div className={styles.columns}><Breakdown title="Task states" values={data.work.states} /><Breakdown title="Workstreams" values={data.work.byWorkstream} /></div><p className={styles.note}>Median completion time: {duration(data.work.medianCompletionMs)}. Task sample limit: {number(data.sources.taskRecordsLimit || data.sources.taskRecords)} records.</p></> : <div className={styles.state}>Task analytics are not configured for this environment. Project intelligence remains available; no missing task data is presented as zero.</div>}
      </section>
      <section className={styles.section}><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>03 / OPERATIONS INTELLIGENCE</p><h2>Operational control</h2></div><span>{data.operations ? "Live source snapshot" : "Not connected"}</span></div>
        {data.operations ? <div className={styles.metrics}><Metric label="Queue depth" value={number(data.operations.queueDepth)} /><Metric label="Owner review" value={number(data.operations.awaitingOwnerReview)} /><Metric label="Active leases" value={number(data.operations.activeLeases)} /><Metric label="Expired leases" value={number(data.operations.expiredLeases)} /><Metric label="Blocked" value={number(data.operations.blocked)} /><Metric label="Failed" value={number(data.operations.failed)} /></div> : <div className={styles.state}>Operations analytics are unavailable until the owner-scoped task source is enabled.</div>}
      </section>
      <footer className={styles.footer}>Source status · Projects: {data.sources.projects} · Tasks: {data.sources.tasks}{data.sources.taskRecords != null ? ` · Sample: ${data.sources.taskRecords}/${data.sources.taskRecordsLimit}` : ""}<br/>This overview reports available records only; it does not trigger or modify work.</footer>
    </>}
  </main>;
}
