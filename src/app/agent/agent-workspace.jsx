"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./agent.module.css";

const WORKSTREAMS = [
  ["core-assistant", "Core Assistant"],
  ["creative-intelligence", "Creative Intelligence"],
  ["autonomous-agent", "Autonomous Agent"],
  ["flow", "Flow"],
  ["shield", "Shield"],
  ["graphicx", "Graphicx"],
  ["learning-videos", "Learning Videos"],
  ["games", "Games"],
];

const STATE_LABELS = {
  queued: "Queued",
  claimed: "In progress",
  checkpointed: "Checkpointed",
  "awaiting-owner-review": "Needs your review",
  blocked: "Blocked",
  failed: "Failed",
  completed: "Completed",
  cancelled: "Cancelled",
};

function formatDate(value) {
  if (!Number.isFinite(value)) return "Time unavailable";
  return new Date(value).toLocaleString();
}

export default function AgentWorkspace() {
  const [records, setRecords] = useState([]);
  const [title, setTitle] = useState("Prepare daily backlog proposal");
  const [workstream, setWorkstream] = useState("autonomous-agent");
  const [actionScope, setActionScope] = useState("read-only");
  const [evidenceRefs, setEvidenceRefs] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [serviceUnavailable, setServiceUnavailable] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/agent/tasks?limit=50", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setServiceUnavailable(response.status === 503);
        throw new Error(data.error || "Aahana could not load the task queue.");
      }
      setServiceUnavailable(false);
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (loadError) {
      setError(loadError.message || "Aahana's task queue is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  async function createTask(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/agent/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          title,
          workstream,
          actionScope,
          idempotencyKey: "agent-ui:" + crypto.randomUUID(),
          priority: 50,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setServiceUnavailable(response.status === 503);
        throw new Error(data.error || "Aahana could not queue this task.");
      }
      setServiceUnavailable(false);
      setNotice(data.inserted === false ? "This request already exists in your queue." : "Task added to your private queue.");
      await loadTasks();
    } catch (createError) {
      setError(createError.message || "Task creation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(record, decision) {
    const taskId = record.task.taskId;
    const evidenceRef = String(evidenceRefs[taskId] || "").trim();
    if (!/^(ci|pr|commit|artifact|test|report|approval|run):\\/\\/[A-Za-z0-9._~:/-]{1,280}$/.test(evidenceRef)) {
      setError("Add a valid evidence reference before approving or rejecting this change.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/agent/tasks/" + encodeURIComponent(taskId) + "/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ decision, expectedRevision: record.revision, evidenceRef }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Aahana could not record your decision.");
      setNotice(decision === "approve" ? "Owner approval recorded." : "Change rejected and recorded.");
      await loadTasks();
    } catch (decisionError) {
      setError(decisionError.message || "The owner decision failed.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelTask(record) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/agent/tasks/" + encodeURIComponent(record.task.taskId) + "/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ expectedRevision: record.revision }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Aahana could not cancel this task.");
      setNotice("Task cancellation recorded.");
      await loadTasks();
    } catch (cancelError) {
      setError(cancelError.message || "Task cancellation failed.");
    } finally {
      setBusy(false);
    }
  }

  const pendingReviews = records.filter((record) => record.task?.state === "awaiting-owner-review");

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <a className={styles.backLink} href="/">← Back to Aahana</a>
          <div className={styles.eyebrow}>AAHANA · AUTONOMOUS WORKSPACE</div>
          <h1>Agent tasks, with you in control.</h1>
          <p>Queue bounded work, inspect its progress and review proposed changes before anything is approved.</p>
        </header>

        <section className={styles.summary} aria-label="Task queue summary">
          <div><span>Tasks</span><strong>{records.length}</strong></div>
          <div><span>Awaiting your review</span><strong>{pendingReviews.length}</strong></div>
          <div><span>Execution policy</span><strong>Approval-gated</strong></div>
        </section>

        {serviceUnavailable && <p className={styles.error} role="status">The Agent task service is not enabled in this environment yet. Your tasks are safe; queue actions will become available after the private service configuration is completed.</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div><span className={styles.kicker}>NEW REQUEST</span><h2>Add a task</h2></div>
            <span className={styles.policyTag}>Owner-scoped</span>
          </div>
          <form className={styles.form} onSubmit={createTask}>
            <label>Task title
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required disabled={serviceUnavailable || busy} />
            </label>
            <div className={styles.formRow}>
              <label>Workstream
                <select value={workstream} onChange={(event) => setWorkstream(event.target.value)} disabled={serviceUnavailable || busy}>
                  {WORKSTREAMS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>Action scope
                <select value={actionScope} onChange={(event) => setActionScope(event.target.value)} disabled={serviceUnavailable || busy}>
                  <option value="read-only">Read-only analysis</option>
                  <option value="draft-change">Draft change · review required</option>
                </select>
              </label>
            </div>
            <div className={styles.formFooter}>
              <p>Draft changes are never auto-approved. Student Mode is excluded from this workspace.</p>
              <button type="submit" disabled={serviceUnavailable || busy || !title.trim()}>{busy ? "Saving…" : "Add to task queue"}</button>
            </div>
          </form>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div><span className={styles.kicker}>YOUR QUEUE</span><h2>Task history</h2></div>
            <button className={styles.refresh} type="button" onClick={loadTasks} disabled={loading || busy}>{loading ? "Refreshing…" : "Refresh"}</button>
          </div>
          {loading ? <p className={styles.empty}>Loading your private task queue…</p> :
            records.length === 0 ? <p className={styles.empty}>{serviceUnavailable ? "Task history is unavailable until the private Agent service is configured." : "No tasks yet. Your queue will appear here after the orchestration service is enabled."}</p> :
            <div className={styles.taskList}>
              {records.map((record) => {
                const task = record.task;
                const terminal = ["completed", "cancelled"].includes(task.state);
                return (
                  <article className={styles.task} key={task.taskId}>
                    <div className={styles.taskTop}>
                      <div><h3>{task.title}</h3><p>{task.workstream} · {task.actionScope === "draft-change" ? "Draft change" : "Read-only"}</p></div>
                      <span className={styles.state}>{STATE_LABELS[task.state] || task.state}</span>
                    </div>
                    <div className={styles.taskMeta}>Revision {record.revision} · Updated {formatDate(task.updatedAt)}</div>
                    {task.checkpoints?.length > 0 && (
                      <ul className={styles.checkpoints}>
                        {task.checkpoints.map((checkpoint) => <li key={checkpoint.checkpointId}>{checkpoint.summary} <span>{checkpoint.evidenceRef}</span></li>)}
                      </ul>
                    )}
                    {task.state === "awaiting-owner-review" && (
                      <div className={styles.review}>
                        <label>Evidence reference
                          <input
                            value={evidenceRefs[task.taskId] || ""}
                            onChange={(event) => setEvidenceRefs((current) => ({ ...current, [task.taskId]: event.target.value }))}
                            placeholder="ci://run/123 or pr://owner/repo/456"
                            disabled={busy}
                          />
                        </label>
                        <div><button type="button" disabled={busy} onClick={() => decide(record, "approve")}>Approve</button><button className={styles.reject} type="button" disabled={busy} onClick={() => decide(record, "reject")}>Reject</button></div>
                      </div>
                    )}
                    {!terminal && <div className={styles.review}><button className={styles.reject} type="button" disabled={busy} onClick={() => cancelTask(record)}>Cancel task</button></div>}
                  </article>
                );
              })}
            </div>
          }
        </section>

        <p className={styles.footerNote}>Aahana never runs arbitrary commands from this page. Worker execution remains disabled until its private credentials, owner identity, scheduled trigger and approved handlers are configured.</p>
      </div>
    </main>
  );
}
