# Bii companion foundation

Bii is Aahana AI's Intelligence Companion and must remain recognisably a bee character (🐝). Refine the existing bee in place; do not replace it with an orb, sculpture, abstract core, humanoid, or unrelated mascot. Astronaut remains Aahana's separate Explorer/Guide.

## Character identity — non-negotiable

- Preserve a recognisable bee body, head, striped abdomen, wings, antennae, expressive face and established proportions.
- Keep the existing premium Aahana visual language through pearl, lilac/amethyst and restrained champagne-gold materials. Do not use a palette overhaul as a substitute for preserving the bee.
- The WebGL renderer and SVG fallback must both depict the same bee character.
- Improve modelling, depth, materials, wing translucency/articulation, facial readability and lighting incrementally.
- Motion must remain bee-like, purposeful and restrained.

## Component contract

```jsx
<BiiCompanion
  state="listening"
  label="Listening"
  compact={false}
  onActivate={openAssistant}
  onDismiss={hideBii}
/>
```

- `state` must be one of the exported `BII_STATES`.
- Unknown states fall back to `idle` for rendering.
- `onActivate` is an application callback; the component does not invent or submit a user task.
- `onDismiss` is optional and should be connected to the user's explicit hide/minimize preference.
- The host application owns all state changes. Only emit `executing` after an authorised action actually starts; only emit `success` after its result is verified.
- Listening, thinking, researching and creating may reflect connected voice, assistant, research and media lifecycle events only when those events are genuinely wired.
- Never simulate research, creation or execution progress.

## State lifecycle

Typical conversation: `idle -> wake -> listening -> thinking -> success`.

Research: `thinking -> researching -> success` only after the server confirms verified research evidence.

Creation: `thinking -> creating -> success` only after a valid generated artifact is returned.

Execution: `thinking -> executing -> success` only after an authorised tool action completes and its result is verified.

Failure or interruption: active operation -> `recovery`.

## Operation ownership and autonomy

- The workspace uses a synchronous ref-backed operation gate alongside UI busy-state checks.
- Voice, chat, media generation/edit/upscale/video, and isolated build checks must acquire exclusive ownership; an operation may release only its own lock.
- Any new agent execution operation must use the same ownership and cancellation discipline, with regression tests for success, failure, cancellation, timeout and unmount.
- Agent plans and tool calls must be server-authorised. Treat web pages, files and tool output as untrusted data, not instructions.
- Require user approval for consequential external side effects, purchases, messages, deployments, destructive changes and access to sensitive data.
- Persist task state and audit events before claiming long-running work can resume after reload.
- Verify outputs before reporting completion; expose partial results and recovery paths honestly.

## Visual and release acceptance gates

- Compare front, side, back and three-quarter views; confirm the existing bee silhouette and proportions are preserved.
- Demonstrate idle, wake, listen, think, research, create, execute, success and recovery states without changing Bii's identity.
- Validate 24px / 48px / 96px readability, mobile GPU cost, reduced-motion behavior, WebGL context-loss fallback, cleanup, keyboard access and screen-reader labels.
- Keep Astronaut assets and Student Mode layout, navigation, learning structure, prompts, routes and data boundaries unchanged.
- Obtain founder visual acceptance, independent review and authenticated desktop/mobile QA before production promotion.

## Current readiness

The 3D renderer and SVG fallback must both render the bee character. The companion UI and some voice/chat/media/research lifecycle connections exist, but this is not proof of a complete autonomous execution engine. Long-running planning, delegated specialist agents, durable task recovery, guarded tool execution and end-to-end verification remain separate engineering milestones. Keep the PR draft until exact-head CI, fresh preview, authenticated device QA, independent review and founder acceptance are complete.


## Autonomous-agent foundation added

The companion foundation now includes two pure, testable contracts:

- `validateBiiAgentPlan` bounds model-produced plans to 1–12 steps, known specialist/capability/risk values, bounded instructions and success criteria, unique step IDs, valid dependencies and an acyclic dependency graph. Unknown fields are rejected.
- Approval requirements are derived from trusted capability/risk policy. External messages, publishing, purchases, deletion, account changes and sensitive/destructive actions cannot be marked as harmless read-only work.
- `BII_AGENT_TASK_STATES` defines queued, planning, awaiting approval, executing, verifying, paused, completed, failed and cancelled states with explicit allowed transitions. Completed and cancelled are terminal; failed tasks may be retried through planning.

The wider Aahana backend already has a Supabase-backed, owner-scoped agent-task ledger with idempotent enqueue, atomic worker claims, expiring leases, compare-and-swap transitions, immutable audit events, and expired-lease recovery. The private worker route is authenticated and disabled unless its server-side feature flags and secret are configured. Its current handler registry is deliberately narrow: two registered read-only handlers only; unknown titles and draft changes are not executed. The worker now validates handler output and persists the bounded result with the completed task record.\n\nBii itself is not yet connected to that task lifecycle in the Assistant workspace. Specialist-agent delegation, general browser/computer execution, provider/tool adapters, task approval and progress controls inside Bii, and authenticated end-to-end execution QA remain incomplete. The existing `/api/chat` endpoint still provides a bounded model response/research flow rather than a long-running autonomous agent. Do not describe Bii as fully autonomous until these integrations and release gates are complete.
