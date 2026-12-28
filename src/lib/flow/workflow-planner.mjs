const INTENTS = Object.freeze([
  { id: "enquiries", terms: ["enquiry", "lead", "prospect", "customer follow-up", "follow up", "customer enquiry", "lead capture"], reason: "Enquiry capture and owner assignment" },
  { id: "invoice", terms: ["invoice", "bill", "supplier", "expense", "payment review", "receipt", "purchase order"], reason: "Invoice field validation and human review" },
  { id: "daily", terms: ["daily", "every morning", "weekday", "daily report", "every day", "spreadsheet", "excel", "email summary"], reason: "Scheduled data collection and summary preparation" },
  { id: "inventory", terms: ["inventory", "stock count", "cycle count", "shrinkage", "bin audit", "rack audit", "stock variance", "warehouse audit"], reason: "Stock evidence collection, variance validation and owner review" },
  { id: "onboarding", terms: ["onboarding", "new employee", "new hire", "employee joining", "employee induction", "staff onboarding"], reason: "Employee detail validation and onboarding ownership" },
  { id: "support", terms: ["support ticket", "customer complaint", "customer support", "service request", "ticket triage", "customer issue"], reason: "Support request validation and response preparation" },
  { id: "content", terms: ["content review", "post approval", "social post", "publish content", "content approval", "marketing review"], reason: "Content checks and human publishing approval" },
  { id: "incident", terms: ["incident", "security alert", "incident response", "outage", "escalation", "service disruption"], reason: "Incident context capture and escalation coordination" },
]);

const MIN_MATCHES = 1;

function containsPhrase(text, phrase) {
  return (" " + text + " ").includes(" " + phrase + " ");
}

export function suggestWorkflowTemplate(request) {
  if (typeof request !== "string" || !request.trim()) {
    return { matched: false, templateId: null, confidence: "none", reason: "Describe the outcome you want first.", planner: "keyword-assisted-v2" };
  }
  // Treat hyphenated compounds as word separators so "follow-up" and
  // "follow up" resolve through the same bounded phrase matcher.
  const normalized = request.toLowerCase().normalize("NFKC").replace(/-/gu, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/gu, " ").trim();
  const ranked = INTENTS.map((intent) => {
    const matches = intent.terms.filter((term) => containsPhrase(normalized, term)).length;
    return { ...intent, matches };
  }).sort((a, b) => b.matches - a.matches || a.id.localeCompare(b.id));
  const best = ranked[0];
  if (!best || best.matches < MIN_MATCHES || ranked[1]?.matches === best.matches) {
    return { matched: false, templateId: null, confidence: "none", reason: "No clear starter matched. Choose a template manually; no workflow was generated.", planner: "keyword-assisted-v2" };
  }
  return {
    matched: true,
    templateId: best.id,
    confidence: best.matches > 1 ? "moderate" : "low",
    reason: best.reason,
    planner: "keyword-assisted-v2",
  };
}
