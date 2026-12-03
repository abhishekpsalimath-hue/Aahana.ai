export function getWavelengthStretchFactor(redshift) {
  if (!Number.isFinite(redshift) || redshift < 0) return null;
  return 1 + redshift;
}

export function getIllustrativeSourceOpacity(redshift) {
  if (!Number.isFinite(redshift) || redshift < 0) return null;
  return Math.max(0.18, 1 - redshift * 0.12);
}
