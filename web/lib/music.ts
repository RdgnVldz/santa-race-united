// Background music: "Jingle Bells" (public domain, 1857), synthesized live with the
// Web Audio API, so no audio file is needed. To use your own song instead, put it at
// public/music.mp3 and it plays in place of the synthesized tune.

const BPM = 160
const BEAT = 60 / BPM
const LEVEL = 0.35
const LOOKAHEAD = 0.6
const FILE_URL = '/music.mp3'
const MUTE_KEY = 'santa-muted'

const FREQ: Record<string, number> = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 }
const BASS: Record<string, { root: number; fifth: number }> = {
  C: { root: 130.81, fifth: 196.0 },
  F: { root: 174.61, fifth: 261.63 },
  G: { root: 196.0, fifth: 293.66 },
}

// Note name + length in beats.
const LINE_A = ['E1', 'E1', 'E2', 'E1', 'E1', 'E2', 'E1', 'G1', 'C1.5', 'D0.5', 'E4']
const LINE_B1 = ['F1', 'F1', 'F1.5', 'F0.5', 'F1', 'E1', 'E1', 'E0.5', 'E0.5', 'E1', 'D1', 'D1', 'E1', 'D2', 'G2']
const LINE_B2 = ['F1', 'F1', 'F1.5', 'F0.5', 'F1', 'E1', 'E1', 'E0.5', 'E0.5', 'G1', 'G1', 'F1', 'D1', 'C4']
export const MELODY = [...LINE_A, ...LINE_B1, ...LINE_A, ...LINE_B2]
const CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'C', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C']
export const LOOP_BEATS = CHORDS.length * 4

export interface MusicEvent {
  beat: number
  kind: 'lead' | 'bass' | 'shake'
  freq: number
  dur: number
  accent?: boolean
}

export function buildEvents(): MusicEvent[] {
  const events: MusicEvent[] = []
  let beat = 0
  for (const token of MELODY) {
    const dur = parseFloat(token.slice(1))
    events.push({ beat, kind: 'lead', freq: FREQ[token[0]], dur })
    beat += dur
  }
  CHORDS.forEach((chord, bar) => {
    events.push({ beat: bar * 4, kind: 'bass', freq: BASS[chord].root, dur: 1.5 })
    events.push({ beat: bar * 4 + 2, kind: 'bass', freq: BASS[chord].fifth, dur: 1.5 })
  })
  // Sleigh-bell shaker on every half beat.
  for (let b = 0; b < LOOP_BEATS * 2; b++) {
    events.push({ beat: b * 0.5, kind: 'shake', freq: 0, dur: 0.1, accent: b % 2 === 1 })
  }
  return events.sort((a, b) => a.beat - b.beat)
}

const EVENTS = buildEvents()

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let timer: ReturnType<typeof setInterval> | null = null
let stopTimer: ReturnType<typeof setTimeout> | null = null
let fadeTimer: ReturnType<typeof setInterval> | null = null
let loopStart = 0
let index = 0
let playing = false
let fileAudio: HTMLAudioElement | null = null
let customCheck: Promise<boolean> | null = null
let muted = readMuted()

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function ensureContext(): AudioContext | null {
  if (ctx) return ctx
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  ctx = new Ctor()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  // One second of white noise, reused for the sleigh bells.
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return ctx
}

function playLead(c: AudioContext, t: number, freq: number, dur: number) {
  const len = Math.max(0.3, dur * BEAT * 1.4)
  const env = c.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(0.5, t + 0.008)
  env.gain.exponentialRampToValueAtTime(0.0001, t + len)
  env.connect(master as GainNode)

  const base = c.createOscillator()
  base.type = 'sine'
  base.frequency.value = freq
  base.connect(env)
  base.start(t)
  base.stop(t + len + 0.05)

  // A quieter octave above gives the bell-like ring.
  const partial = c.createOscillator()
  partial.type = 'triangle'
  partial.frequency.value = freq * 2
  const partialGain = c.createGain()
  partialGain.gain.value = 0.25
  partial.connect(partialGain)
  partialGain.connect(env)
  partial.start(t)
  partial.stop(t + len + 0.05)
}

function playBass(c: AudioContext, t: number, freq: number, dur: number) {
  const len = dur * BEAT
  const env = c.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(0.4, t + 0.01)
  env.gain.exponentialRampToValueAtTime(0.0001, t + len)
  env.connect(master as GainNode)
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = freq
  osc.connect(env)
  osc.start(t)
  osc.stop(t + len + 0.05)
}

function playShake(c: AudioContext, t: number, accent: boolean) {
  const src = c.createBufferSource()
  src.buffer = noise
  const filter = c.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = 7000
  const env = c.createGain()
  env.gain.setValueAtTime(accent ? 0.16 : 0.08, t)
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
  src.connect(filter)
  filter.connect(env)
  env.connect(master as GainNode)
  src.start(t)
  src.stop(t + 0.08)
}

function tick() {
  if (!ctx || !master || !playing) return
  const now = ctx.currentTime
  for (;;) {
    const ev = EVENTS[index]
    const t = loopStart + ev.beat * BEAT
    if (t > now + LOOKAHEAD) break
    if (t >= now - 0.05) {
      const when = Math.max(t, now)
      if (ev.kind === 'lead') playLead(ctx, when, ev.freq, ev.dur)
      else if (ev.kind === 'bass') playBass(ctx, when, ev.freq, ev.dur)
      else playShake(ctx, when, ev.accent === true)
    }
    index++
    if (index >= EVENTS.length) {
      index = 0
      loopStart += LOOP_BEATS * BEAT
    }
  }
}

function startSynth() {
  const c = ensureContext()
  if (!c || !master) return
  void c.resume()
  master.gain.cancelScheduledValues(c.currentTime)
  master.gain.setTargetAtTime(muted ? 0 : LEVEL, c.currentTime, 0.05)
  loopStart = c.currentTime + 0.15
  index = 0
  if (timer) clearInterval(timer)
  timer = setInterval(tick, 100)
}

function stopSynth() {
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
  }
  stopTimer = setTimeout(() => {
    if (timer) clearInterval(timer)
    timer = null
  }, 2000)
}

function startFile() {
  if (fadeTimer) clearInterval(fadeTimer)
  if (!fileAudio) {
    fileAudio = new Audio(FILE_URL)
    fileAudio.loop = true
  }
  fileAudio.volume = 0.7
  fileAudio.muted = muted
  fileAudio.currentTime = 0
  void fileAudio.play().catch(() => {})
}

function stopFile() {
  const audio = fileAudio
  if (!audio) return
  if (fadeTimer) clearInterval(fadeTimer)
  fadeTimer = setInterval(() => {
    audio.volume = Math.max(0, audio.volume - 0.05)
    if (audio.volume <= 0.01) {
      audio.pause()
      if (fadeTimer) clearInterval(fadeTimer)
      fadeTimer = null
    }
  }, 100)
}

function hasCustomTrack(): Promise<boolean> {
  if (!customCheck) {
    customCheck = fetch(FILE_URL, { method: 'HEAD' })
      .then((res) => res.ok && (res.headers.get('content-type') ?? '').includes('audio'))
      .catch(() => false)
  }
  return customCheck
}

// Browsers only allow sound after a click or tap, so call this from one.
export function unlockAudio() {
  const c = ensureContext()
  if (c && c.state === 'suspended') void c.resume()
}

export function startMusic() {
  if (playing) return
  playing = true
  if (stopTimer) {
    clearTimeout(stopTimer)
    stopTimer = null
  }
  void hasCustomTrack().then((custom) => {
    if (!playing) return
    if (custom) startFile()
    else startSynth()
  })
}

export function stopMusic() {
  if (!playing) return
  playing = false
  stopSynth()
  stopFile()
}

export function isMuted(): boolean {
  return muted
}

export function setMuted(value: boolean) {
  muted = value
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0')
  } catch {
    // ignore: the setting just will not be remembered
  }
  if (playing && ctx && master) master.gain.setTargetAtTime(value ? 0 : LEVEL, ctx.currentTime, 0.05)
  if (fileAudio) fileAudio.muted = value
}

// The first click or tap anywhere unlocks sound (needed after a page refresh).
if (typeof window !== 'undefined') window.addEventListener('pointerdown', unlockAudio)