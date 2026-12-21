# Bii companion foundation

Bii is Aahana's Intelligence Companion and must remain the existing bee character (🐝). Astronaut remains the universe explorer and guide. The Bii component is mounted in the assistant workspace behind a dismissible companion surface; this does not make the feature production-approved.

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
- The host application owns all state changes. Only emit `executing` after an authorized action actually starts; only emit `success` after its result is verified.
- `listening`, `thinking`, and `creating` are connected to browser speech, assistant request, and image/video lifecycle events respectively.
- `researching` and `executing` remain unbound until real backend lifecycle events exist; never simulate them.

## Bii identity — protected

- Bii remains a bee character: preserve the bee body, wings, antennae, expressive face/eyes, and established proportions.
- Refine the existing bee in place; do not replace it with an orb, sculpture, abstract core, humanoid, or unrelated mascot.
- Do not remove or abstract away the features that make Bii recognisably a bee.
- Do not change the character's identity, silhouette, or established visual direction without explicit founder approval.

## State lifecycle

Typical conversation: `idle -> wake -> listening -> thinking -> success`.

Creation: `thinking -> creating -> success`.

Failure or interruption: active operation -> `recovery`.

Dismissal: any active state may transition to `rest` only where the state model permits it. Wake from rest via `rest -> wake`.

## Operation ownership

The workspace uses a synchronous ref-backed operation gate alongside UI busy-state checks. Voice, chat submission, media generation/editing/upscale/video, and isolated build checks must acquire exclusive ownership; an operation may release only its own lock. Keep both overlap orderings covered by regression tests (for example, voice starting during chat and chat starting during voice). Do not add a new operation class without wiring it into the same ownership model and testing cleanup on success, failure, cancellation, and unmount.

## 3D bee refinement

The current Three.js implementation is the starting point for Bii's 3D bee character. Refine its existing bee anatomy, proportions, face, antennae, body, wings, materials, lighting, and motion without changing the character identity. The SVG fallback must continue to represent the same bee character when WebGL cannot initialize or its context is lost.

Before visual approval:
- compare front, side, back and three-quarter views against the existing bee to confirm identity and proportions are preserved;
- refine wing articulation, facial readability, body materials, lighting and shading incrementally;
- validate idle, wake, listen, think, create, execute, success and recovery motion;
- test 24px / 48px / 96px readability, mobile thermal/GPU cost and WebGL fallback;
- complete originality review;
- do not replace Astronaut art or change Student Mode surfaces.

## Accessibility and performance

- Keep keyboard activation and visible focus.
- Keep the status announcement concise.
- Respect `prefers-reduced-motion`.
- Keep the character dismissible and outside critical controls.
- Pause nonessential animation when hidden or off-screen.

## Current readiness

The Bii foundation includes a mounted Three.js 3D bee prototype, a 2D fallback, and operation-ownership regression coverage. Exact-head CI and a READY preview are necessary but not sufficient for release. Authenticated end-to-end workspace/device QA, independent review, and founder approval of the refined bee character remain outstanding. This work is not production release approval; do not merge or promote until those gates are complete.
