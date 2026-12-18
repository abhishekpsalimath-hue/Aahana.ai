import { buildIntelligenceInsights, calculateBusinessMetrics, calculateOperationsMetrics, calculateWorkMetrics } from "./intelligence-metrics.mjs";

const DOMAIN_FIELDS = {
  business: { numeric: ["revenue", "previousRevenue", "cost", "orders", "customers"], text: ["period"] },
  work: { numeric: ["estimatedHours", "actualHours"], text: ["title", "status", "dueAt", "owner", "project"] },
  operations: { numeric: ["unitsProcessed", "unitsDefective", "unitsOnTime", "unitsDue", "operatingCost"], text: ["period", "process", "location"] },
};
const MAX_ROWS = 500;
const MAX_NUMBER = 1e12;

function hasValidIsoCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value);
  if (!match) return true;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

export function validateIntelligenceDataset(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Dataset must be a JSON object." };
  }
  const keys = Object.keys(input);
  if (keys.some((key) => !Object.hasOwn(DOMAIN_FIELDS, key))) {
    return { ok: false, error: "Only business, work and operations datasets are supported." };
  }
  const dataset = { business: [], work: [], operations: [] };
  for (const domain of Object.keys(DOMAIN_FIELDS)) {
    const rows = input[domain] ?? [];
    if (!Array.isArray(rows) || rows.length > MAX_ROWS) {
      return { ok: false, error: domain + " must be an array with at most 500 records." };
    }
    const allowed = new Set([...DOMAIN_FIELDS[domain].numeric, ...DOMAIN_FIELDS[domain].text]);
    for (const [index, row] of rows.entries()) {
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        return { ok: false, error: domain + " record " + (index + 1) + " must be an object." };
      }
      if (Object.keys(row).some((key) => !allowed.has(key))) {
        return { ok: false, error: domain + " record " + (index + 1) + " contains an unsupported field." };
      }
      const clean = {};
      for (const field of DOMAIN_FIELDS[domain].numeric) {
        if (row[field] === undefined || row[field] === null || row[field] === "") continue;
        if (typeof row[field] !== "number" || !Number.isFinite(row[field]) || row[field] < 0 || row[field] > MAX_NUMBER) {
          return { ok: false, error: domain + "." + field + " must be a finite non-negative number." };
        }
        clean[field] = row[field];
      }
      for (const field of DOMAIN_FIELDS[domain].text) {
        if (row[field] === undefined || row[field] === null || row[field] === "") continue;
        if (typeof row[field] !== "string" || row[field].length > 160) {
          return { ok: false, error: domain + "." + field + " must be text up to 160 characters." };
        }
        clean[field] = row[field].trim();
      }
      if (domain === "work" && clean.status && !["completed", "open", "in-progress", "blocked", "cancelled"].includes(clean.status)) {
        return { ok: false, error: "work.status must be completed, open, in-progress, blocked or cancelled." };
      }
      if (domain === "work" && clean.dueAt &&
        (!Number.isFinite(Date.parse(clean.dueAt)) || !hasValidIsoCalendarDate(clean.dueAt))) {
        return { ok: false, error: "work.dueAt must be a valid date." };
      }
      if (domain === "operations" && clean.unitsProcessed !== undefined && clean.unitsDefective !== undefined && clean.unitsDefective > clean.unitsProcessed) {
        return { ok: false, error: "operations.unitsDefective cannot exceed unitsProcessed." };
      }
      if (domain === "operations" && clean.unitsDue !== undefined && clean.unitsOnTime !== undefined && clean.unitsOnTime > clean.unitsDue) {
        return { ok: false, error: "operations.unitsOnTime cannot exceed unitsDue." };
      }
      dataset[domain].push(clean);
    }
  }
  return { ok: true, dataset };
}

export function analyzeIntelligenceDataset(input) {
  const validation = validateIntelligenceDataset(input);
  if (!validation.ok) return validation;
  const dataset = validation.dataset;
  return {
    ok: true,
    metrics: {
      business: calculateBusinessMetrics(dataset.business),
      work: calculateWorkMetrics(dataset.work),
      operations: calculateOperationsMetrics(dataset.operations),
    },
    insights: buildIntelligenceInsights(dataset),
    recordCounts: Object.fromEntries(Object.entries(dataset).map(([key, rows]) => [key, rows.length])),
  };
}
