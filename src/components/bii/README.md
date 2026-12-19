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
- `listening`, `thinking`, and `creating` are currently connected to browser speech, assistant request, and image/video lifecycle events respectively.
- `researching` and `executing` remain unbound until real backend lifecycle events exist; never simulate them.

## State lifecycle

Typical conversation: `idle -> wake -> listening -> thinking -> success`.

Creation: `thinking -> creating -> success`.

Failure or interruption: active operation -> `recovery`.

Dismissal: any active state may transition to `rest` only where the state model permits it. Wake from rest via `rest -> wake`.

The workspace currently uses independent event handlers to update Bii state. Avoid overlapping voice recognition and assistant requests until lifecycle ownership/concurrency handling is hardened; regression coverage for both event orderings is required before merge.

## 3D companion prototype

A lightweight Three.js Bii prototype is now mounted in the companion surface. It uses procedural 3D geometry, pearl/plum/gold materials, translucent wings, state-aware movement, and a 2D SVG fallback when WebGL cannot initialize or its context is lost. The renderer is retained across Bii state changes rather than recreated on every state transition. This is a working 3D prototype, not the final approved character model.

Before visual approval:
- review front, side, back and three-quarter silhouettes;
- refine face, body proportions, wing articulation and material response;
- validate idle, wake, listen, think, create, execute, success and recovery motion;
- test 24px / 48px / 96px readability, mobile thermal/GPU cost and WebGL fallback;
- complete originality review;
- do not replace Astronaut art or change Student Mode surfaces.

## Accessibility and performance

- Keep keyboard activation and visible focus.
- Keep the status announcement concise.
- Respect `prefers-reduced-motion`.
- Keep the character dismissible and outside critical controls.
- Pause nonessential animation when hidden or off-screen in the eventual integrated version.

## Current readiness

The Bii foundation now includes a mounted Three.js 3D prototype with a 2D fallback. Authenticated end-to-end workspace QA remains outstanding, and the final 3D character direction is not approved. This work is not a production release approval; do not merge or promote until concurrency regressions, signed-in QA, and visual approval are complete.
