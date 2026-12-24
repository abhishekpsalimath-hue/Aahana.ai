# Aahana native canvas video renderer

Status: initial browser-side rendering primitive; not yet connected to a production UI or deployed.

## What it does

`renderNativeCanvasVideo` records a caller-supplied Canvas 2D animation with the browser's `captureStream` and `MediaRecorder` APIs. It provides a deterministic frame callback, bounded duration (30 seconds), bounded frame rate (12–30 fps), bounded canvas dimensions (up to 3840×2160), progress reporting, cancellation, and cleanup of capture tracks.

It emits WebM using a browser-supported codec (VP9/VP8 where available). Canvas resource limits are checked before capture to avoid accidentally attempting oversized browser renders. It does not claim MP4 output. The caller must provide the composition and only load assets it is authorized to access.

## What it does not do

- No text-prompt-to-photoreal-video generation.
- No AI model, inference provider, or paid API.
- No audio mixing in this first cut.
- No asset resolver, durable job queue, storage upload, or UI integration.
- No guarantee that every browser supports the same codecs or that output quality is identical.

## Integration requirements

1. Feature-detect `HTMLCanvasElement.prototype.captureStream` and `MediaRecorder`; call `MediaRecorder.isTypeSupported` before offering export.
2. Build an Aahana composition renderer that draws local/protected assets and procedural motion into the canvas.
3. Use a visible cancel control wired to an AbortController.
4. Upload completed output only through an authenticated owner-scoped private storage path; never accept arbitrary asset URLs.
5. Validate output playback on target Android and desktop browsers.
6. Add MP4 and audio only after selecting and testing a compatible muxing/encoding implementation and its license.

This is a first native rendering primitive, not a complete Video Studio release.
