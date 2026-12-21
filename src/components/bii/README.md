# Bii companion foundation

Bii is Aahana's Intelligence Companion, represented by a premium futuristic three-dimensional intelligence form: a luminous pearl/amethyst core, precision orbital structures, restrained champagne-gold detailing and state-driven motion. Bii is not a cartoon bee, humanoid, generic orb, or decorative floating sculpture. The approved direction is a distinctive, refined intelligence presence with visual depth and purposeful geometry. Astronaut remains the universe explorer and guide.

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
- `listening`, `thinking`, and `creating` may reflect connected voice, assistant and media lifecycle events only when those events are actually wired.
- `researching` and `executing` remain unbound until real backend lifecycle events exist; never simulate them.

## Visual identity — protected

- Preserve the premium intelligence-core direction: pearl, amethyst/lilac and restrained champagne-gold materials; layered translucent depth; finely machined orbital geometry.
- Avoid cartoon facial features, bee anatomy, antennae, wings, limbs, humanoid proportions, and generic untextured spheres.
- The Three.js artwork and SVG fallback must communicate the same visual identity.
- State changes may alter light, orbit cadence and subtle core response, but must not imply an operation succeeded unless the host reports verified success.

## State lifecycle

Typical conversation: `idle -> wake -> listening -> thinking -> success`.

Creation: `thinking -> creating -> success`.

Failure or interruption: active operation -> `recovery`.

Dismissal: any active state may transition to `rest` only where the state model permits it. Wake from rest via `rest -> wake`.

## Operation ownership

The workspace uses a synchronous ref-backed operation gate alongside UI busy-state checks. Voice, chat submission, media generation/edit/upscale/video, and isolated build checks must acquire exclusive ownership; an operation may release only its own lock. Keep both overlap orderings covered by regression tests (for example, voice starting during chat and chat starting during voice). Do not add a new operation class without wiring it into the same ownership model and testing cleanup on success, failure, cancellation, and unmount.

## Visual acceptance gates

- Review front, side, back and three-quarter views; confirm recognizable depth and intentional silhouette.
- Validate idle, wake, listening, thinking, creating, executing, success and recovery responses.
- Test 24px / 48px / 96px readability, mobile thermal/GPU cost and SVG fallback.
- Respect reduced motion, pause off-screen/hidden animation, and retain keyboard focus and concise status announcements.
- Complete originality and independent visual review.
- Do not replace Astronaut art or change Student Mode surfaces.

## Current readiness

This change establishes the approved visual direction in the live Three.js artwork and matching SVG fallback. It does not complete voice, research, creation or execution lifecycle integration, nor authenticated workspace/device QA. Exact-head CI and a READY preview are necessary but not sufficient for release. Keep the PR draft until all visual, functional, accessibility, performance, independent-review and founder-approval gates pass.
