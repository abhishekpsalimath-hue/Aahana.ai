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
