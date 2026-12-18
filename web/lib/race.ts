// Where a runner is (0 to 1) at a given time, by interpolating between keyframes.
export function progressAt(
  path: number[],
  elapsedSec: number,
  keyframeInterval: number
): number {
  if (elapsedSec <= 0) return 0
  const pos = elapsedSec / keyframeInterval
  const i = Math.floor(pos)
  if (i >= path.length - 1) return path[path.length - 1]
  const frac = pos - i
  return path[i] + (path[i + 1] - path[i]) * frac
}