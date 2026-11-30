// The supplied astronaut portrait is 857px wide by 1536px high.
// Height-to-width ratio of the transparent astronaut canvas (380 × 225).
export const ASTRONAUT_ASPECT_RATIO = 380 / 225;
export const ASTRONAUT_POSITION_TRANSITION_MS = 9200;
// Let each random destination finish its CSS transition before choosing another.
export const ASTRONAUT_MOVE_INTERVAL_MS = 11200;

export function getAstronautPlacement({
  viewportWidth,
  viewportHeight,
  offsetTop = 0,
  mobile = false,
  random = Math.random,
}) {
  if (![viewportWidth, viewportHeight, offsetTop].every(Number.isFinite) ||
      viewportWidth <= 0 || viewportHeight <= 0 || offsetTop < 0 ||
      typeof random !== "function") {
    throw new TypeError("A valid visual viewport is required.");
  }

  const desiredWidth = mobile ? Math.min(128, Math.max(104, viewportWidth * 0.34)) : Math.min(148, Math.max(112, viewportWidth * 0.1));
  const sideInset = 10;
  const minTop = offsetTop + (mobile ? 76 : 84);
  const bottomReserve = mobile ? 108 : 144;
  // If the Android keyboard leaves too little vertical room, shrink the
  // companion to fit or hide it rather than letting it cover the composer.
  const availableHeight = Math.max(0, viewportHeight - (minTop - offsetTop) - bottomReserve);
  const width = mobile ? Math.min(desiredWidth, availableHeight / ASTRONAUT_ASPECT_RATIO) : desiredWidth;
  const height = width * ASTRONAUT_ASPECT_RATIO;
  const visible = width >= (mobile ? 44 : 64) && viewportWidth >= width + sideInset * 2;
  const maxLeft = Math.max(sideInset, viewportWidth - width - sideInset);
  const maxTop = Math.max(minTop, offsetTop + viewportHeight - height - bottomReserve);
  const sample = () => {
    const value = random();
    if (!Number.isFinite(value)) throw new TypeError("Random placement samples must be finite.");
    return Math.min(1, Math.max(0, value));
  };
  const horizontalRandom = sample();
  const verticalRandom = sample();

  return {
    left: Math.round(sideInset + horizontalRandom * Math.max(0, maxLeft - sideInset)),
    top: Math.round(minTop + verticalRandom * Math.max(0, maxTop - minTop)),
    width,
    height,
    visible,
  };
}
