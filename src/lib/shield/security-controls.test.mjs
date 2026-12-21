import test from "node:test";
import assert from "node:assert/strict";
import { updateEvidenceReview, getEvidenceReviewSummary } from "./security-controls.mjs";

test("counts a gap as assigned only when both an owner and due date are present", () => {
  const ownerOnly = updateEvidenceReview({}, "mfa", {
    status: "gap-found", note: "Remediation owner identified", remediationOwner: "Security lead",
  });
  const dateOnly = updateEvidenceReview({}, "least", {
    status: "gap-found", note: "Target date identified", dueDate: "2026-12-30",
  });
  const complete = updateEvidenceReview({}, "backup", {
    status: "gap-found", note: "Restore testing needs follow-up",
    remediationOwner: "Platform lead", dueDate: "2026-12-30",
  });

  assert.equal(getEvidenceReviewSummary(ownerOnly.reviews).remediationAssigned, 0);
  assert.equal(getEvidenceReviewSummary(dateOnly.reviews).remediationAssigned, 0);
  assert.equal(getEvidenceReviewSummary(complete.reviews).remediationAssigned, 1);
});

test("does not count remediation metadata on evidence-present controls as assigned gaps", () => {
  const review = updateEvidenceReview({}, "encrypt", {
    status: "evidence-present", note: "Configuration verified",
    remediationOwner: "Security lead", dueDate: "2026-12-30",
  });
  assert.equal(getEvidenceReviewSummary(review.reviews).remediationAssigned, 0);
});
