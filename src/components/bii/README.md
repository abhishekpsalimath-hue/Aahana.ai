# Bii companion foundation

Bii is Aahana's intelligence companion. Astronaut remains the universe explorer and guide. The Bii component is mounted in the assistant workspace behind a dismissible companion surface; this does not make the feature production-approved.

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

## State lifecycle

Typical conversation: `idle -> wake -> listening -> thinking -> success`.

Creation: `thinking -> creating -> success`.

Failure or interruption: active operation -> `recovery`.

Dismissal: any active state may transition to `rest` only where the state model permits it. Wake from rest via `rest -> wake`.

## Operation ownership

The workspace uses a synchronous ref-backed operation gate alongside UI busy-state checks. Voice, chat submission, media generation/editing/upscale/video, and isolated build checks must acquire exclusive ownership; an operation may release only its own lock. Keep both overlap orderings covered by regression tests (for example, voice starting during chat and chat starting during voice). Do not add a new operation class without wiring it into the same ownership model and testing cleanup on success, failure, cancellation, and unmount.

## 3D companion prototype

A lightweight Three.js Bii prototype is mounted in the companion surface. The revised direction replaces the bee-like mascot scaffolding with a faceted ceramic-pearl intelligence core, three translucent precision vanes, fine optical orbit rings, lilac energy accents and champagne-gold details. State-aware motion adjusts the vanes, orbit alignment and core illumination; it does not rely on facial expressions or literal wings. A matching sculptural SVG fallback is used when WebGL cannot initialize or its context is lost. The renderer is retained across Bii state changes rather than recreated on every state transition. This is a procedural implementation of the founder-selected visual direction, not a final authored production model.

Before visual approval:
- review front, side, back and three-quarter silhouettes;
- refine core proportions, vane spacing, orbital geometry and material response;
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

The Bii foundation includes a mounted Three.js sculptural-core prototype, a matching 2D fallback, state-aware motion and operation-ownership regression coverage. The founder-selected visual direction is documented; this implementation is an initial procedural interpretation and still needs visual acceptance. Exact-head CI and a READY preview are necessary but not sufficient for release. Authenticated end-to-end workspace/device QA and independent review remain outstanding. This work is not production release approval; do not merge or promote until those gates are complete.
