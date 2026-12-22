"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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

const EVIDENCE_PATTERN = /^(ci|pr|commit|artifact|test|report|approval|run):[/]{2}[A-Za-z0-9._~:/-]{1,280}$/;

async function readResponse(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) throw new Error("Please sign in again to access your private Bii tasks.");
    if (response.status === 409) throw new Error(data.error || "This task changed. Refresh the queue and try again.");
    if (response.status === 503) throw new Error(data.error || "The private task service is not enabled in this environment yet.");
    throw new Error(data.error || fallback);
  }
  return data;
}

export default function BiiTaskDock({ prompt = "" }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const wasOpenRef = useRef(false);
  const tasksRequestRef = useRef(null);
  const openRef = useRef(false);
  const [title, setTitle] = useState("");
  const [records, setRecords] = useState([]);
  const [evidenceRefs, setEvidenceRefs] = useState({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTasks = useCallback(async () => {
    if (!openRef.current) return;
    tasksRequestRef.current?.abort();
    const controller = new AbortController();
    tasksRequestRef.current = controller;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/agent/tasks?limit=30", {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      const data = await readResponse(response, "Bii could not load your task queue.");
      if (!controller.signal.aborted) {
        setRecords(Array.isArray(data.records) ? data.records : []);
      }
    } catch (loadError) {
      if (loadError.name !== "AbortError") {
        setError(loadError.message || "Bii task history is unavailable.");
      }
    } finally {
      if (tasksRequestRef.current === controller) {
        tasksRequestRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    openRef.current = open;
    if (!open) {
      if (wasOpenRef.current) rootRef.current?.querySelector('button')?.focus();
      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    loadTasks();
    document.getElementById("bii-task-title")?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      tasksRequestRef.current?.abort();
      tasksRequestRef.current = null;
    };
  }, [open, loadTasks]);

  function openDock() {
    setTitle(String(prompt || "").trim().slice(0, 160));
    setError("");
    setNotice("");
    setOpen(true);
  }

  async function delegate(event) {
    event.preventDefault();
    const taskTitle = title.trim();
    if (!taskTitle || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/agent/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          title: taskTitle,
          workstream: "core-assistant",
          actionScope: "read-only",
          idempotencyKey: "bii-dock:" + crypto.randomUUID(),
          priority: 50,
        }),
      });
      const data = await readResponse(response, "Bii could not save this task.");
      setNotice(data.inserted === false ? "This request is already in your private queue." : "Request saved to your private Bii task queue.");
      await loadTasks();
    } catch (createError) {
      setError(createError.message || "Bii could not create this task.");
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
      await readResponse(response, "Bii could not cancel this task.");
      setNotice("Task cancellation recorded.");
      await loadTasks();
    } catch (cancelError) {
      setError(cancelError.message || "Task cancellation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(record, decision) {
    const taskId = record.task.taskId;
    const evidenceRef = String(evidenceRefs[taskId] || "").trim();
    if (!EVIDENCE_PATTERN.test(evidenceRef)) {
      setError("Add a valid evidence reference before recording an owner decision.");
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
      await readResponse(response, "Bii could not record your decision.");
      setNotice(decision === "approve" ? "Owner approval recorded." : "Change rejection recorded.");
      await loadTasks();
    } catch (decisionError) {
      setError(decisionError.message || "Owner review failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section ref={rootRef} aria-label="Bii task controls" style={{ position: "fixed", right: 18, bottom: 18, zIndex: 80, width: "min(390px, calc(100vw - 36px))", color: "#f7f0ff" }}>
      <button type="button" onClick={open ? () => setOpen(false) : openDock} aria-expanded={open} aria-controls="bii-task-dock-panel" style={{ display: "block", marginLeft: "auto", marginBottom: open ? 8 : 0, border: "1px solid #c7a7ee88", borderRadius: 999, padding: "10px 16px", color: "#fff", background: "linear-gradient(135deg,#68468e,#3a2857)", boxShadow: "0 8px 28px #10091d66", fontWeight: 650, cursor: "pointer" }}>
        {open ? "Close Bii tasks" : "Delegate to Bii · View tasks"}
      </button>
      <div id="bii-task-dock-panel" hidden={!open} style={{ maxHeight: "min(72vh, 680px)", overflowY: "auto", border: "1px solid #cbb2ed66", borderRadius: 20, padding: 16, background: "linear-gradient(155deg,#21162feF,#100d1bf7)", boxShadow: "0 18px 55px #07040dcc", backdropFilter: "blur(18px)" }}>
          <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <div><div style={{ color: "#d4b9f4", fontSize: 10, letterSpacing: ".16em" }}>BII · YOUR TASKS</div><h2 style={{ margin: "4px 0 0", fontSize: 19 }}>Delegate with control</h2></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close Bii tasks" style={{ border: "1px solid #ffffff35", borderRadius: 99, width: 32, height: 32, color: "#fff", background: "#ffffff12", cursor: "pointer" }}>×</button>
          </header>
          <form onSubmit={delegate} style={{ display: "grid", gap: 8, padding: 12, borderRadius: 14, background: "#ffffff0b", border: "1px solid #ffffff18" }}>
            <label htmlFor="bii-task-title" style={{ fontSize: 12, color: "#e8ddf7" }}>What should Bii track as a task?</label>
            <textarea id="bii-task-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} rows={2} required placeholder="Describe a bounded task…" style={{ width: "100%", resize: "vertical", boxSizing: "border-box", borderRadius: 10, padding: 10, color: "#fff", background: "#0d0916", border: "1px solid #8c70ac88" }} />
            <div style={{ color: "#bfb0d2", fontSize: 11 }}>Creates an owner-scoped, read-only task. It does not start the private worker or imply that work has executed.</div>
            <button type="submit" disabled={busy || !title.trim()} style={{ border: 0, borderRadius: 10, padding: "10px 12px", color: "#241633", background: "#dfc9f8", fontWeight: 700, cursor: busy ? "wait" : "pointer", opacity: busy || !title.trim() ? .55 : 1 }}>{busy ? "Saving…" : "Delegate request"}</button>
          </form>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 0 8px" }}>
            <strong style={{ fontSize: 13 }}>Task history</strong>
            <button type="button" onClick={loadTasks} disabled={loading || busy} style={{ border: 0, color: "#ddc5f8", background: "transparent", cursor: "pointer" }}>{loading ? "Loading…" : "Refresh"}</button>
          </div>
          {loading && records.length === 0 ? <p style={{ color: "#c8b9d9", fontSize: 12 }}>Loading your private tasks…</p> : null}
          {!loading && !error && records.length === 0 ? <p style={{ color: "#c8b9d9", fontSize: 12 }}>No tasks yet. Delegate a bounded request to start your queue.</p> : null}
          <div style={{ display: "grid", gap: 8 }}>
            {records.map((record) => {
              const task = record.task || {};
              const terminal = ["completed", "cancelled", "failed"].includes(task.state);
              return (
                <article key={task.taskId} style={{ padding: 11, border: "1px solid #ffffff1c", borderRadius: 12, background: "#ffffff08" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                    <strong style={{ fontSize: 12, lineHeight: 1.4 }}>{task.title}</strong>
                    <span style={{ flexShrink: 0, color: "#e1c7fa", fontSize: 10 }}>{STATE_LABELS[task.state] || task.state || "Unknown"}</span>
                  </div>
                  <div style={{ color: "#b9a9ca", fontSize: 10, marginTop: 5 }}>Revision {record.revision} · {task.workstream || "Aahana"}</div>
                  {Array.isArray(task.checkpoints) && task.checkpoints.length > 0 ? (
                    <ol style={{ paddingLeft: 18, color: "#e3d9ef", fontSize: 11 }}>
                      {task.checkpoints.map((checkpoint) => <li key={checkpoint.checkpointId}>{checkpoint.summary} <span style={{ color: "#b9a9ca" }}>· {checkpoint.evidenceRef}</span></li>)}
                    </ol>
                  ) : null}
                  {task.state === "awaiting-owner-review" ? (
                    <div style={{ display: "grid", gap: 7, marginTop: 9 }}>
                      <input value={evidenceRefs[task.taskId] || ""} onChange={(event) => setEvidenceRefs((current) => ({ ...current, [task.taskId]: event.target.value }))} placeholder="ci://run/123 or pr://owner/repo/456" aria-label={"Evidence reference for " + task.title} style={{ width: "100%", boxSizing: "border-box", borderRadius: 8, padding: 8, color: "#fff", background: "#0d0916", border: "1px solid #8c70ac88" }} />
                      <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" disabled={busy} onClick={() => decide(record, "approve")}>Approve</button>
                        <button type="button" disabled={busy} onClick={() => decide(record, "reject")}>Reject</button>
                      </div>
                    </div>
                  ) : null}
                  {!terminal ? <button type="button" disabled={busy} onClick={() => cancelTask(record)} style={{ marginTop: 8, border: "1px solid #d8a5b866", borderRadius: 8, padding: "6px 9px", color: "#f3c7d8", background: "#6b334022", cursor: "pointer" }}>Cancel task</button> : null}
                </article>
              );
            })}
          </div>
          {error ? <p role="alert" style={{ color: "#ffb8c4", fontSize: 12, marginBottom: 0 }}>{error}</p> : null}
          {notice ? <p role="status" style={{ color: "#d5f0d8", fontSize: 12, marginBottom: 0 }}>{notice}</p> : null}
          <p style={{ color: "#a99ab8", fontSize: 10, lineHeight: 1.5, marginBottom: 0 }}>Bii only reports persisted task state. Worker execution remains private and disabled until its release gates pass.</p>
      </div>
    </section>
  );
}
