"use client";

import { useMemo, useState } from "react";
import {
  COMPANY_WORKFORCE_DEPARTMENTS,
  COMPANY_WORKFORCE_ROLE_TEMPLATES,
  getCompanyWorkforceRegistrySummary,
} from "@/lib/company-workforce/registry.mjs";
import styles from "./workforce.module.css";

const LEVEL_ORDER = ["department_head", "director", "manager", "team_lead", "specialist", "analyst", "coordinator", "support", "intern"];
const LEVEL_LABELS = {
  department_head: "Department head",
  director: "Director",
  manager: "Manager",
  team_lead: "Team lead",
  specialist: "Specialist",
  analyst: "Analyst",
  coordinator: "Coordinator",
  support: "Support",
  intern: "Intern",
};

export default function WorkforceWorkspace() {
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const summary = getCompanyWorkforceRegistrySummary();
  const executives = COMPANY_WORKFORCE_ROLE_TEMPLATES.filter((role) => role.level === "executive");
  const departments = useMemo(() => COMPANY_WORKFORCE_DEPARTMENTS
    .filter(([id]) => departmentFilter === "all" || departmentFilter === id)
    .map(([id, name, executiveOwner]) => ({
      id,
      name,
      executiveOwner,
      roles: LEVEL_ORDER.map((level) => COMPANY_WORKFORCE_ROLE_TEMPLATES.find((role) => role.roleId === `${id}.${level}`)).filter(Boolean),
    })), [departmentFilter]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <a className={styles.backLink} href="/agent">← Back to Agent workspace</a>
          <p className={styles.eyebrow}>AAHANA · COMPANY OPERATING SYSTEM</p>
          <h1>Company workforce</h1>
          <p className={styles.intro}>A separate organisational workforce for Aahana—independent of the five Aahana agents and Bii's two specialist seats.</p>
        </header>

        <section className={styles.metrics} aria-label="Company workforce registry summary">
          <article><span>Executive roles</span><strong>{executives.length}</strong></article>
          <article><span>Departments</span><strong>{summary.departmentCount}</strong></article>
          <article><span>Role templates</span><strong>{summary.roleTemplateCount}</strong></article>
          <article><span>Workers provisioned</span><strong>{summary.provisionedWorkerCount}</strong></article>
        </section>

        <section className={styles.notice} aria-label="Execution status">
          <span className={styles.noticeDot} />
          <div>
            <strong>Architecture and role templates only</strong>
            <p>No worker identities or credentials are provisioned. Autonomous execution is disabled until owner-authenticated identity, durable queue, sandbox, audit and recovery gates are accepted.</p>
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="executive-heading">
          <div className={styles.panelHeader}>
            <div><p className={styles.kicker}>01 / LEADERSHIP</p><h2 id="executive-heading">Executive leadership</h2></div>
            <span className={styles.tag}>Reports to CEO</span>
          </div>
          <div className={styles.executives}>
            {executives.map((role) => (
              <article className={styles.executive} key={role.roleId}>
                <span className={styles.roleLevel}>EXECUTIVE</span>
                <h3>{role.title}</h3>
                <p>{role.charter}</p>
                <small>{role.reportsTo ? `Reports to ${role.reportsTo.toUpperCase()}` : "Company owner / root authority"}</small>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="departments-heading">
          <div className={styles.panelHeader}>
            <div><p className={styles.kicker}>02 / ORGANISATION</p><h2 id="departments-heading">Department hierarchy</h2></div>
            <label className={styles.filter}>Filter department
              <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
                <option value="all">All departments</option>
                {COMPANY_WORKFORCE_DEPARTMENTS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </div>
          <div className={styles.departments}>
            {departments.map((department) => (
              <article className={styles.department} key={department.id}>
                <header>
                  <div><span className={styles.departmentIndex}>DEPARTMENT</span><h3>{department.name}</h3></div>
                  <span className={styles.tag}>Executive owner: {department.executiveOwner.toUpperCase()}</span>
                </header>
                <ol className={styles.roleList}>
                  {department.roles.map((role) => (
                    <li key={role.roleId}>
                      <div className={styles.roleMain}>
                        <strong>{role.title}</strong>
                        <span>{LEVEL_LABELS[role.level]}</span>
                      </div>
                      <div className={styles.roleMeta}>
                        <span>Reports to {role.reportsTo?.replaceAll("_", " ").toUpperCase()}</span>
                        <span>{role.executionMode === "read_draft_only" ? "Read / draft only" : "Approval-gated"}</span>
                        <span>Budget $0 · Compute 0</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </section>

        <footer className={styles.footer}>
          <p>Registry: {summary.registryId} · Version {summary.version} · {summary.aahanaAgentSeatCount} Aahana agent seats remain separate.</p>
          <a href="/agent">Open bounded Agent task queue →</a>
        </footer>
      </div>
    </main>
  );
}
