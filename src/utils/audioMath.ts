export function computeSpatialPan(index: number, total: number, maxSpread = 0.62): number {
  if (total <= 1) return 0;
  const clampedIdx = Math.max(0, Math.min(total - 1, index));
  const normalized = (clampedIdx / (total - 1)) * 2 - 1;
  return Number((normalized * maxSpread).toFixed(3));
}

export function computeDirectionalPitchMultiplier(
  direction: 'left' | 'right' | 'neutral',
  index: number,
  total: number,
): number {
  const stepOffset = total > 1 ? ((index % 5) - 2) * 0.018 : 0;
  const dirBoost = direction === 'right' ? 0.025 : direction === 'left' ? -0.02 : 0;
  return Number((1 + stepOffset + dirBoost).toFixed(4));
}
