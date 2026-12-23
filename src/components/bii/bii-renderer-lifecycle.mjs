export function canAnimateBiiRenderer({
  disposed = false,
  contextLost = false,
  reducedMotion = false,
  documentHidden = false,
  visible = true,
} = {}) {
  return !disposed && !contextLost && !reducedMotion && !documentHidden && visible;
}
