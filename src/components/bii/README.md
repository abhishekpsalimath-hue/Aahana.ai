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

## Visual asset replacement

The current CSS character is a layout/interaction placeholder, not approved final artwork. Replace its body markup with the approved Bii 3D asset/renderer only after:
- one canonical model is approved across front/side/back/three-quarter views;
- wing, core and eye materials are consistent across poses;
- exported assets include a lightweight mobile fallback;
- animation clips map to the state names above;
- no Astronaut art or Student Mode surfaces are replaced.

## Accessibility and performance

- Keep keyboard activation and visible focus.
- Keep the status announcement concise.
- Respect `prefers-reduced-motion`.
- Keep the character dismissible and outside critical controls.
- Pause nonessential animation when hidden or off-screen in the eventual integrated version.

## Current readiness

The Bii foundation and isolated preview build successfully, but authenticated end-to-end workspace QA remains outstanding. The final 3D character direction is not approved. This work is not a production release approval; do not merge or promote until concurrency regressions, signed-in QA, and visual approval are complete.
