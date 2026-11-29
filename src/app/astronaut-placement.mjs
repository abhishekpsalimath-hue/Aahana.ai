export const ASTRONAUT_ASPECT_RATIO = 1536 / 857;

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

  const width = mobile ? 68 : Math.min(112, Math.max(88, viewportWidth * 0.08));
  const height = width * ASTRONAUT_ASPECT_RATIO;
  const sideInset = 10;
  const minTop = offsetTop + (mobile ? 76 : 84);
  const bottomReserve = mobile ? 108 : 144;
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
  };
}
