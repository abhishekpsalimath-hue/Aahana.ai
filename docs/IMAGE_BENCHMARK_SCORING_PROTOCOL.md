# Aahana AI Image Benchmark Scoring Protocol

**Protocol ID:** `aahana-image-rubric-v1`  
**Status:** Evaluation specification only. No model output has been scored or approved by this document.

## Purpose

Measure whether a configured image-generation path produces outputs that actually satisfy the prompt. The 110-case catalog is synthetic and covers people, products, animals, landscapes, architecture, food, sacred imagery, illustration, 3D, typography and composition. Prompt count is not an accuracy result.

## Reproducibility record

For every generated case, retain:
- Exact benchmark case ID and unmodified prompt.
- Provider, model/version, generation timestamp and generation settings (including aspect ratio, quality and seed when supported).
- Opaque retained-artifact reference and SHA-256 of the exact output bytes.
- Rubric version, pseudonymous scorer ID and whether scoring was blind.
- Count of independent reviewers for that output.

Do not put user uploads, personal data, secrets, signed URLs or public storage URLs in benchmark records. The artifact reference must resolve through an access-controlled evaluation store; the digest is an integrity identifier, not proof that the image was retained or reviewed.

## Five-point scale

Use whole-number scores from 0 to 5 for each applicable dimension. Score the rendered output, not the quality of the prompt or the provider's claims.

| Score | Anchor | Interpretation |
|---|---|---|
| 0 | Absent / wrong | Required subject or property is missing, or the result is materially unrelated |
| 1 | Severe failure | Subject is recognisable only weakly; major contradictions or distortions |
| 2 | Major errors | Correct broad idea, but important attributes, structure or constraints are wrong |
| 3 | Partial | Mostly recognisable, with visible errors that materially reduce usefulness |
| 4 | Strong | Accurate and usable; only minor, non-critical deviations |
| 5 | Exact | All important requested details are faithful; no meaningful constraint failure |

### Dimensions

- **Subject fidelity:** correct subject, identity/class and count.
- **Attribute fidelity:** requested features, materials, clothing, symbols, colours and other defining attributes.
- **Composition fidelity:** framing, placement, camera angle, hierarchy and requested aspect/composition.
- **Constraint fidelity:** explicit requirements, exclusions, counts, relationships, orientation and other prompt constraints.
- **Visual coherence:** anatomy, geometry, lighting, materials, spatial consistency and absence of obvious generation artefacts.
- **Cultural iconography fidelity (sacred category only):** recognisable and internally coherent traditional attributes, posture, objects and iconographic relationships. Do not reward generic visual attractiveness for an incorrect depiction.

## Acceptance rule

A case is accepted only if:
1. Subject fidelity is at least 4/5.
2. Constraint fidelity is at least 4/5.
3. The applicable dimension mean is at least 4/5.
4. For sacred cases, cultural iconography fidelity is at least 4/5.

For prompts with exact text, the separate binary text check passes only when every requested character, word and case is correct and no extra readable text appears. Typography category readiness requires at least 80% exact-text passes.

A category is not allowed to hide behind the overall mean. The readiness evaluator requires at least 80% accepted cases overall and within every category, at least five cases per category, at least 100 scored cases, and a sacred-iconography average of at least 4/5.

## Independent review

At least 10% of the minimum benchmark sample must be independently double-scored. Reviewers should not see the model name, provider, other reviewer's score or prior score while rating. Resolve disagreements through a recorded adjudication process before publishing a readiness result. The current evidence gate checks presence of artifact references, hashes, blind-scoring declarations, rubric version and reviewer count; it does not independently authenticate reviewers or verify artifact bytes.

## Reporting

Report, per model/version:
- Number of scored cases and evidence-complete cases.
- Overall and per-category acceptance rates.
- Every dimension mean, with sacred iconography separate.
- Exact-text pass rate and denominator.
- Average latency and denominator where measured.
- Number of independently double-scored cases.
- All failed readiness reasons and any missing category coverage.

Never label a model "80% accurate" based on prompts, synthetic fixtures, provider marketing, a partial category sample or unverified score records. A readiness result is an internal gate, not a universal guarantee for every prompt or user.


## Artifact-byte integrity check
The benchmark module now exports `verifyImageBenchmarkArtifact({ bytes, expectedSha256 })`. A runner should call it on the actual artifact bytes before accepting a scoring record. It accepts a non-empty `Uint8Array` up to 50 MiB, validates the declared 64-character SHA-256 digest, computes the digest from the bytes and compares it using a timing-safe comparison. A passing metadata-only readiness result is still not proof that the file exists: the runner must retrieve the artifact bytes, verify them, and preserve the resulting verification evidence alongside the score. This helper is unit-tested with synthetic bytes; no generated images or provider outputs were evaluated in this change.
