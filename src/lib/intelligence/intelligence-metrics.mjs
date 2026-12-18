export const INTELLIGENCE_DOMAINS = [
  { id: "business", label: "Business intelligence", description: "Understand growth, revenue, customers and financial health." },
  { id: "work", label: "Work intelligence", description: "Understand delivery, workload, priorities and team execution." },
  { id: "operations", label: "Operations intelligence", description: "Understand throughput, quality, inventory, service and cost." },
];

const finite = (value) => {
  if (typeof value !== "number" && typeof value !== "string") return 0;
  if (typeof value === "string" && value.trim() === "") return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};
const hasNumericValue = (value) =>
  (typeof value === "number" || typeof value === "string") &&
  !(typeof value === "string" && value.trim() === "") &&
  Number.isFinite(Number(value));
const sum = (rows, key) => rows.reduce((total, row) => total + finite(row?.[key]), 0);
const completePairs = (rows, numeratorKey, denominatorKey) => rows.filter((row) =>
  hasNumericValue(row?.[numeratorKey]) && hasNumericValue(row?.[denominatorKey])
);
const ratio = (numerator, denominator) => denominator > 0 ? numerator / denominator : null;
const round = (value, digits = 1) => value == null ? null : Number(value.toFixed(digits));

export function calculateBusinessMetrics(rows = []) {
  const revenue = sum(rows, "revenue");
  const costs = sum(rows, "cost");
  const orders = sum(rows, "orders");
  const customers = sum(rows, "customers");
  const previousRevenue = sum(rows, "previousRevenue");
  return {
    revenue, costs, grossProfit: revenue - costs,
    grossMarginPct: round(ratio(revenue - costs, revenue) == null ? null : ratio(revenue - costs, revenue) * 100),
    orders, customers,
    averageOrderValue: round(ratio(revenue, orders), 2),
    revenueChangePct: previousRevenue > 0 ? round(((revenue - previousRevenue) / previousRevenue) * 100) : null,
  };
}

export function calculateWorkMetrics(rows = [], { now = Date.now() } = {}) {
  const total = rows.length;
  const completed = rows.filter((row) => row?.status === "completed").length;
  const cancelled = rows.filter((row) => row?.status === "cancelled").length;
  const activeTotal = total - cancelled;
  const open = activeTotal - completed;
  const overdue = rows.filter((row) =>
    row?.status !== "completed" && row?.status !== "cancelled" &&
    row?.dueAt && Date.parse(row.dueAt) < now
  ).length;
  const estimates = sum(rows, "estimatedHours");
  const actuals = sum(rows, "actualHours");
  return {
    total, completed, cancelled, open, overdue,
    completionPct: round(ratio(completed, activeTotal) == null ? null : ratio(completed, activeTotal) * 100),
    estimatedHours: estimates, actualHours: actuals,
    hoursVariance: round(actuals - estimates, 1),
  };
}

export function calculateOperationsMetrics(rows = []) {
  const unitsProcessed = sum(rows, "unitsProcessed");
  const unitsDefective = sum(rows, "unitsDefective");
  const unitsOnTime = sum(rows, "unitsOnTime");
  const unitsDue = sum(rows, "unitsDue");
  const operatingCost = sum(rows, "operatingCost");
  const qualityRows = completePairs(rows, "unitsDefective", "unitsProcessed");
  const serviceRows = completePairs(rows, "unitsOnTime", "unitsDue");
  const costRows = completePairs(rows, "operatingCost", "unitsProcessed");
  const qualityUnitsProcessed = sum(qualityRows, "unitsProcessed");
  const qualityUnitsDefective = sum(qualityRows, "unitsDefective");
  const serviceUnitsDue = sum(serviceRows, "unitsDue");
  const serviceUnitsOnTime = sum(serviceRows, "unitsOnTime");
  return {
    unitsProcessed, unitsDefective,
    defectRatePct: round(ratio(qualityUnitsDefective, qualityUnitsProcessed) == null ? null : ratio(qualityUnitsDefective, qualityUnitsProcessed) * 100),
    onTimeRatePct: round(ratio(serviceUnitsOnTime, serviceUnitsDue) == null ? null : ratio(serviceUnitsOnTime, serviceUnitsDue) * 100),
    qualitySample: { unitsProcessed: qualityUnitsProcessed, unitsDefective: qualityUnitsDefective },
    serviceSample: { unitsDue: serviceUnitsDue, unitsOnTime: serviceUnitsOnTime },
    operatingCost,
    costPerUnit: round(ratio(sum(costRows, "operatingCost"), sum(costRows, "unitsProcessed")), 2),
  };
}

export function buildIntelligenceInsights({ business = [], work = [], operations = [] } = {}, { now = Date.now() } = {}) {
  const b = calculateBusinessMetrics(business);
  const w = calculateWorkMetrics(work, { now });
  const o = calculateOperationsMetrics(operations);
  const insights = [];
  if (b.revenueChangePct != null) insights.push({
    id: "business-revenue-trend", domain: "business",
    severity: b.revenueChangePct < 0 ? "warning" : "positive",
    title: b.revenueChangePct < 0 ? "Revenue is declining" : "Revenue is growing",
    detail: `Revenue changed by ${b.revenueChangePct}% against the supplied comparison period.`,
    evidence: { revenue: b.revenue, previousRevenue: sum(business, "previousRevenue") },
  });
  if (w.overdue > 0) insights.push({
    id: "work-overdue", domain: "work", severity: "warning",
    title: `${w.overdue} overdue work item${w.overdue === 1 ? "" : "s"}`,
    detail: "Review owners, blockers and due dates for open overdue work.",
    evidence: { overdue: w.overdue, open: w.open },
  });
  if (o.defectRatePct != null) insights.push({
    id: "operations-quality", domain: "operations",
    severity: o.defectRatePct > 3 ? "warning" : "positive",
    title: o.defectRatePct > 3 ? "Quality needs attention" : "Quality is within the 3% reference threshold",
    detail: `Observed defect rate: ${o.defectRatePct}% of processed units.`,
    evidence: o.qualitySample,
  });
  if (o.onTimeRatePct != null && o.onTimeRatePct < 95) insights.push({
    id: "operations-service-level", domain: "operations", severity: "warning",
    title: "On-time service is below 95%",
    detail: `On-time rate is ${o.onTimeRatePct}%. Investigate capacity and bottlenecks.`,
    evidence: o.serviceSample,
  });
  return insights;
}
