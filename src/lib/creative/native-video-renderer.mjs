const MAX_DURATION_SECONDS = 30;
const MAX_FPS = 30;
const MIN_FPS = 12;
const MAX_WIDTH = 3840;
const MAX_HEIGHT = 2160;
const MAX_PIXELS = MAX_WIDTH * MAX_HEIGHT;
const MIME_TYPES = Object.freeze(["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"]);

function chooseMimeType(Recorder) {
  if (typeof Recorder.isTypeSupported !== "function") return "";
  return MIME_TYPES.find((type) => Recorder.isTypeSupported(type)) || "";
}

function abortError() {
  return new DOMException("Video rendering was cancelled.", "AbortError");
}

/**
 * Render an Aahana-native Canvas composition to a browser-recorded WebM.
 * This is procedural/composited video, not prompt-to-photoreal-video inference.
 * The caller owns asset authorization and must draw only locally available assets.
 */
export async function renderNativeCanvasVideo({
  canvas,
  durationSeconds,
  fps = 24,
  drawFrame,
  signal,
  onProgress,
  MediaRecorderClass = globalThis.MediaRecorder,
  now = () => performance.now(),
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  if (!canvas || typeof canvas.captureStream !== "function" ||
      !canvas.getContext || !canvas.getContext("2d")) {
    throw new TypeError("A canvas with a 2D context and captureStream support is required.");
  }
  if (!Number.isInteger(canvas.width) || !Number.isInteger(canvas.height) || canvas.width < 16 || canvas.height < 16 || canvas.width > MAX_WIDTH || canvas.height > MAX_HEIGHT || canvas.width * canvas.height > MAX_PIXELS) {
    throw new RangeError("Canvas dimensions must be at least 16×16 and no larger than 3840×2160.");
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > MAX_DURATION_SECONDS) {
    throw new RangeError("Native video duration must be greater than 0 and no more than 30 seconds.");
  }
  if (!Number.isInteger(fps) || fps < MIN_FPS || fps > MAX_FPS) {
    throw new RangeError("Native video frame rate must be an integer from 12 to 30 fps.");
  }
  if (typeof drawFrame !== "function") throw new TypeError("A frame drawing callback is required.");
  if (typeof MediaRecorderClass !== "function") throw new TypeError("This browser does not support MediaRecorder video export.");
  if (signal?.aborted) throw abortError();

  const frameCount = Math.ceil(durationSeconds * fps);
  const stream = canvas.captureStream(fps);
  let recorder;
  let stopped = false;
  let chunks = [];
  let removeAbort = () => {};
  const stopTracks = () => {
    for (const track of stream.getTracks()) {
      try { track.stop(); } catch {}
    }
  };

  try {
    const mimeType = chooseMimeType(MediaRecorderClass);
    recorder = new MediaRecorderClass(stream, mimeType ? { mimeType } : undefined);
    const blob = new Promise((resolve, reject) => {
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      });
      recorder.addEventListener("error", () => reject(new Error("Browser video encoding failed.")), { once: true });
      recorder.addEventListener("stop", () => {
        const result = new Blob(chunks, { type: recorder.mimeType || mimeType || "video/webm" });
        chunks = [];
        if (result.size === 0) reject(new Error("Browser produced an empty video file."));
        else resolve(result);
      }, { once: true });
    });

    const abort = () => {
      if (stopped) return;
      stopped = true;
      try { if (recorder.state !== "inactive") recorder.stop(); } catch {}
    };
    signal?.addEventListener("abort", abort, { once: true });
    removeAbort = () => signal?.removeEventListener("abort", abort);

    recorder.start(250);
    const startedAt = now();
    for (let frame = 0; frame < frameCount; frame += 1) {
      if (signal?.aborted || stopped) throw abortError();
      const timestampSeconds = Math.min(frame / fps, durationSeconds);
      await drawFrame({ context: canvas.getContext("2d"), canvas, frame, frameCount, timestampSeconds, progress: frame / frameCount });
      onProgress?.(Math.round(((frame + 1) / frameCount) * 95));
      const targetElapsed = ((frame + 1) / fps) * 1000;
      const elapsed = now() - startedAt;
      if (targetElapsed > elapsed) await wait(targetElapsed - elapsed);
    }
    if (signal?.aborted || stopped) throw abortError();
    onProgress?.(97);
    await new Promise((resolve) => {
      if (recorder.state === "inactive") return resolve();
      recorder.addEventListener("stop", resolve, { once: true });
      recorder.stop();
    });
    stopped = true;
    const output = await blob;
    if (!output.type.startsWith("video/webm")) throw new Error("Browser returned an unsupported video container.");
    onProgress?.(100);
    return Object.freeze({ blob: output, mimeType: output.type, extension: "webm", durationSeconds, fps, frameCount, bytes: output.size, renderer: "aahana-native-canvas" });
  } catch (error) {
    if (recorder && recorder.state !== "inactive") {
      try { recorder.stop(); } catch {}
    }
    chunks = [];
    throw error;
  } finally {
    removeAbort();
    stopTracks();
  }
}

export const NATIVE_VIDEO_RENDER_LIMITS = Object.freeze({
  maxDurationSeconds: MAX_DURATION_SECONDS,
  maxWidth: MAX_WIDTH,
  maxHeight: MAX_HEIGHT,
  maxPixels: MAX_PIXELS,
  minFps: MIN_FPS,
  maxFps: MAX_FPS,
  container: "webm",
  encoding: "browser MediaRecorder; supported codec varies by browser",
  audio: "not included in this initial renderer",
  promptToVideo: false,
  photorealGeneration: false,
});
