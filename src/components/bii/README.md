# Bii companion foundation

Bii is Aahana's intelligence companion. Astronaut remains the universe explorer and guide. This package is deliberately isolated and is not mounted into the assistant workspace yet.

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
- `researching`, `creating`, and `executing` must be driven by actual task lifecycle events, never by elapsed-time animation.

## State lifecycle

Typical conversation: `idle -> wake -> listening -> thinking -> idle`.

Research: `thinking -> researching -> thinking -> success`.

Creation: `thinking -> creating -> success`.

Authorized action: `thinking -> executing -> success` (or `recovery` on failure).

Dismissal: any active state may transition to `rest` only where the state model permits it. Wake from rest via `rest -> wake`.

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

## Current scope

This foundation is not yet connected to Aahana's conversation events, voice pipeline, task router, or production UI. No production readiness is implied.
