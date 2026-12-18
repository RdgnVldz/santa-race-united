import { randomInt, randomUUID } from 'node:crypto'
import type { RacePlan } from './types'

// One sample every half second; the host screen interpolates between samples.
export const KEYFRAME_INTERVAL = 0.5

// Small seeded random generator (mulberry32) so tests can reproduce a race.
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round4 = (n: number) => Math.round(n * 10000) / 10000

// Builds one runner's progress (0 to 1) at every keyframe, ending exactly at `target`.
function buildPath(rand: () => number, steps: number, target: number): number[] {
  // Three random sine waves make the runner speed up and slow down.
  const waves = [0, 1, 2].map(() => ({
    amp: 0.15 + rand() * 0.4,
    freq: 0.5 + rand() * 3.5,
    phase: rand() * Math.PI * 2,
  }))

  // Speed is never below 0.15, so a runner can never move backwards.
  const speed = (t: number) => {
    let s = 1
    for (const w of waves) s += w.amp * Math.sin(2 * Math.PI * w.freq * t + w.phase)
    return Math.max(0.15, s)
  }

  const distance = [0]
  for (let i = 1; i <= steps; i++) {
    const step = (speed((i - 1) / steps) + speed(i / steps)) / 2
    distance.push(distance[i - 1] + step)
  }

  // Rescale so the final sample lands exactly on the target.
  const total = distance[steps]
  return distance.map((d) => round4((d / total) * target))
}

export interface GenerateOptions {
  winnerIndex?: number // tests only
  seed?: number // tests only
}

export function generateRace(
  participantIds: string[],
  durationSec: number,
  raceNumber: number,
  options: GenerateOptions = {}
): RacePlan {
  if (participantIds.length < 2) {
    throw new Error('A race needs at least 2 participants.')
  }

  // The winner comes from a cryptographically secure source.
  const winnerIndex = options.winnerIndex ?? randomInt(participantIds.length)
  const winnerId = participantIds[winnerIndex]

  // The seed only shapes the paths. It does not influence who wins.
  const rand = mulberry32(options.seed ?? randomInt(2 ** 31))

  // Shuffle the others so the two "contenders" are picked at random.
  const others = participantIds.filter((id) => id !== winnerId)
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = others[i]
    others[i] = others[j]
    others[j] = tmp
  }

  // Winner finishes at 1. Two contenders end 3-6% short (a visible but close
  // finish). Everyone else ends 7-20% short.
  const targets = new Map<string, number>([[winnerId, 1]])
  others.forEach((id, i) => {
    const gap = i < 2 ? 0.03 + rand() * 0.03 : 0.07 + rand() * 0.13
    targets.set(id, 1 - gap)
  })

  const steps = Math.ceil(durationSec / KEYFRAME_INTERVAL)
  const paths: Record<string, number[]> = {}
  for (const id of participantIds) {
    paths[id] = buildPath(rand, steps, targets.get(id) as number)
  }

  return {
    raceId: randomUUID(),
    raceNumber,
    durationSec,
    winnerId,
    keyframeInterval: KEYFRAME_INTERVAL,
    paths,
  }
}