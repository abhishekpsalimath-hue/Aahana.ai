export function canStartBiiVoiceInput({ busy = false, buildBusy = false, imageGenerating = false, imageUpscaling = false, videoGenerating = false } = {}) {
  return !busy && !buildBusy && !imageGenerating && !imageUpscaling && !videoGenerating;
}

export function canSubmitBiiRequest({ busy = false, buildBusy = false, imageGenerating = false, videoGenerating = false, imageUpscaling = false, voiceActive = false } = {}) {
  return !busy && !buildBusy && !imageGenerating && !videoGenerating && !imageUpscaling && !voiceActive;
}

export function canStartBiiMediaOperation({
  busy = false,
  buildBusy = false,
  imageGenerating = false,
  imageUpscaling = false,
  videoGenerating = false,
  voiceActive = false,
} = {}) {
  return !busy && !buildBusy && !imageGenerating && !imageUpscaling && !videoGenerating && !voiceActive;
}

export function canStartBiiBuildOperation({ busy = false, buildBusy = false, imageGenerating = false, imageUpscaling = false, videoGenerating = false, voiceActive = false } = {}) {
  return !busy && !buildBusy && !imageGenerating && !imageUpscaling && !videoGenerating && !voiceActive;
}

/** Ref-backed gate that closes the same-tick gap before React state rerenders. */
export function tryAcquireBiiOperation(gate, owner) {
  if (!gate || typeof owner !== "string" || !owner || gate.current) return false;
  gate.current = owner;
  return true;
}

export function releaseBiiOperation(gate, owner) {
  if (!gate || gate.current !== owner) return false;
  gate.current = null;
  return true;
}
