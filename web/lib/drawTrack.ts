import { progressAt } from './race'
import type { RacePlan } from './types'
import { ACCENTS, drawRacer } from './characters'
import type { Logo } from './logo'

// Logical canvas size. CSS scales it to fit any screen.
export const W = 1920
export const H = 1080

const START_X = 430
export const FINISH_X = 1640
const HORIZON_Y = 250
const BOTTOM_Y = 1000
const MAX_LANES = 30

export interface Tweens {
  y: Record<string, number>
  lane: Record<string, number> // the lane a racer currently holds
  alpha: Record<string, number> // fades racers in and out of the top lanes
}
export const createTweens = (): Tweens => ({ y: {}, lane: {}, alpha: {} })

export interface SceneState {
  plan: RacePlan
  names: Record<string, string>
  elapsed: number // seconds since the race started (negative during the countdown)
  dt: number // seconds since the previous frame
  tweens: Tweens
  logo?: Logo | null // optional sponsor logo for the finish banner
    hideId?: string // a racer the finale draws itself
}

type Ctx = CanvasRenderingContext2D

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export function hash(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000
  return h / 1000
}

// ---------- scenery ----------

function drawTree(ctx: Ctx, x: number, y: number, s: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.fillStyle = '#7a4a21'
  ctx.fillRect(-7, -22, 14, 24)
  const layers = [
    { w: 62, top: -150, bottom: -78 },
    { w: 50, top: -112, bottom: -52 },
    { w: 38, top: -76, bottom: -24 },
  ]
  for (const l of layers) {
    ctx.fillStyle = '#2f8f4e'
    ctx.beginPath()
    ctx.moveTo(0, l.top)
    ctx.lineTo(l.w, l.bottom)
    ctx.lineTo(-l.w, l.bottom)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff' // snow on the branches
    ctx.beginPath()
    ctx.moveTo(0, l.top)
    ctx.lineTo(l.w * 0.45, l.top + (l.bottom - l.top) * 0.45)
    ctx.lineTo(-l.w * 0.45, l.top + (l.bottom - l.top) * 0.45)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawPole(ctx: Ctx, x: number, topY: number, bottomY: number) {
  const stripe = 22
  ctx.save()
  for (let y = topY, i = 0; y < bottomY; y += stripe, i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e63946' : '#ffffff'
    ctx.fillRect(x - 7, y, 14, Math.min(stripe, bottomY - y))
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.strokeRect(x - 7, topY, 14, bottomY - topY)
  ctx.fillStyle = 'rgba(120,150,170,0.45)'
  ctx.beginPath()
  ctx.ellipse(x, bottomY, 24, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawHouse(ctx: Ctx, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = '#d62828'
  ctx.fillRect(-34, -44, 68, 44)
  ctx.fillStyle = '#7b2d26'
  ctx.beginPath()
  ctx.moveTo(-44, -44)
  ctx.lineTo(0, -82)
  ctx.lineTo(44, -44)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(-44, -44)
  ctx.lineTo(0, -82)
  ctx.lineTo(10, -74)
  ctx.lineTo(-30, -44)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffd166'
  ctx.fillRect(-22, -32, 14, 14)
  ctx.fillRect(8, -32, 14, 14)
  ctx.fillStyle = '#5b3a1a'
  ctx.fillRect(-8, -22, 16, 22)
  ctx.restore()
}

const TREES: [number, number, number][] = [
  [70, 18, 0.95],
  [250, 36, 0.7],
  [560, 26, 0.8],
  [930, 40, 0.65],
  [1110, 22, 0.8],
  [1500, 34, 0.7],
  [1830, 20, 1],
]

const PATCHES: [number, number, number][] = [
  [200, 420, 90],
  [620, 330, 70],
  [980, 520, 110],
  [1350, 400, 80],
  [1760, 560, 100],
  [320, 760, 100],
  [800, 700, 90],
  [1180, 840, 120],
  [1700, 900, 90],
  [140, 940, 80],
  [560, 1030, 100],
  [1000, 1040, 90],
]

const BANNER_W = 400
const BANNER_H = 112

// A sponsor banner hung between two candy-cane poles above the finish line.
function drawBanner(ctx: Ctx, logo: Logo | null) {
  const x1 = FINISH_X - BANNER_W
  const top = HORIZON_Y - 135
  drawPole(ctx, x1, top, HORIZON_Y + 35)
  drawPole(ctx, FINISH_X, top, HORIZON_Y + 35)

  const by = top + 8
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 5
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, x1, by, BANNER_W, BANNER_H, 8)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = '#0033a0'
  ctx.lineWidth = 5
  roundRect(ctx, x1, by, BANNER_W, BANNER_H, 8)
  ctx.stroke()

  if (logo) {
    const k = Math.min((BANNER_W - 44) / logo.sw, (BANNER_H - 28) / logo.sh)
    const dw = logo.sw * k
    const dh = logo.sh * k
    ctx.drawImage(
      logo.img,
      logo.sx,
      logo.sy,
      logo.sw,
      logo.sh,
      x1 + (BANNER_W - dw) / 2,
      by + (BANNER_H - dh) / 2,
      dw,
      dh
    )
  } else {
    // shown until the logo file is added
    ctx.fillStyle = '#0033a0'
    ctx.font = 'bold 40px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('UNITED AIRLINES', x1 + BANNER_W / 2, by + BANNER_H / 2)
  }
}

function drawBackground(ctx: Ctx, logo: Logo | null) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 60)
  sky.addColorStop(0, '#b6dff8')
  sky.addColorStop(1, '#e6f4fc')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, HORIZON_Y + 80)

  // sun with soft rays
  ctx.save()
  ctx.translate(W - 130, 30)
  ctx.fillStyle = 'rgba(255,245,160,0.35)'
  for (let i = 0; i < 9; i++) {
    ctx.rotate(Math.PI / 9)
    ctx.fillRect(-14, 0, 28, 330)
  }
  ctx.restore()
  ctx.fillStyle = '#fff200'
  circle(ctx, W - 130, 30, 105)

  // snowy ground with a rolling horizon
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(0, HORIZON_Y + 25)
  ctx.bezierCurveTo(W * 0.25, HORIZON_Y - 20, W * 0.6, HORIZON_Y + 40, W, HORIZON_Y)
  ctx.lineTo(W, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()

  for (const [x, y, s] of TREES) drawTree(ctx, x, HORIZON_Y + y, s)

  ctx.fillStyle = '#e4eef6'
  for (const [x, y, w] of PATCHES) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, w * 0.14, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // start marker
  ctx.strokeStyle = 'rgba(120,160,190,0.5)'
  ctx.lineWidth = 4
  ctx.setLineDash([16, 14])
  ctx.beginPath()
  ctx.moveTo(START_X, HORIZON_Y + 40)
  ctx.lineTo(START_X, H - 30)
  ctx.stroke()
  ctx.setLineDash([])

  // finish line: checkered strip, candy-cane poles and the North Pole house
  const top = HORIZON_Y + 30
  const bottom = H - 20
  const sq = 20
  for (let y = top, row = 0; y < bottom; y += sq, row++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (row + c) % 2 === 0 ? '#1d1d1d' : '#ffffff'
      ctx.fillRect(FINISH_X - sq + c * sq, y, sq, Math.min(sq, bottom - y))
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.2)'
  ctx.lineWidth = 1
  ctx.strokeRect(FINISH_X - sq, top, sq * 2, bottom - top)
  drawBanner(ctx, logo)
  drawPole(ctx, FINISH_X, H - 160, H - 20)
  drawHouse(ctx, FINISH_X + 150, HORIZON_Y + 10)
}

// ---------- name bubble ----------

function drawBubble(
  ctx: Ctx,
  text: string,
  rightX: number,
  centerY: number,
  highlight: boolean
) {
  ctx.save()
  ctx.font = 'bold 34px Arial, sans-serif'
  let label = text
  while (ctx.measureText(label).width > 330 && label.length > 3) {
    label = label.slice(0, -2)
  }
  if (label !== text) label = `${label}…`

  const w = ctx.measureText(label).width + 36
  const h = 54
  const x = rightX - w
  const y = centerY - h / 2

  ctx.fillStyle = highlight ? '#ffe27a' : '#ffffff'
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 3.5
  roundRect(ctx, x, y, w, h, 18)
  ctx.fill()
  ctx.stroke()

  // little tail pointing at Santa
  ctx.beginPath()
  ctx.moveTo(rightX - 30, y + h - 2)
  ctx.lineTo(rightX + 6, y + h + 16)
  ctx.lineTo(rightX - 8, y + h - 2)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(rightX - 30, y + h)
  ctx.lineTo(rightX + 6, y + h + 16)
  ctx.lineTo(rightX - 8, y + h)
  ctx.stroke()
  ctx.fillStyle = highlight ? '#ffe27a' : '#ffffff'
  ctx.fillRect(rightX - 29, y + h - 4, 20, 5)

  ctx.fillStyle = '#111111'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + w / 2, centerY + 1)
  ctx.restore()
}

// ---------- the whole scene ----------

export function drawScene(ctx: Ctx, state: SceneState) {
  const { plan, names, elapsed, dt, tweens } = state

  ctx.clearRect(0, 0, W, H)
  drawBackground(ctx, state.logo ?? null)

  const ids = Object.keys(plan.paths)

  // Each racer keeps the same character for the whole race (neighbours always differ).
  const slot: Record<string, number> = {}
  ids.forEach((id, i) => (slot[id] = i))

  const ranked = ids
    .map((id) => ({
      id,
      p: progressAt(plan.paths[id], elapsed, plan.keyframeInterval),
    }))
    .sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : 1))

  const lanes = Math.min(MAX_LANES, ids.length)
  const spacing = Math.min(120, 720 / lanes)
  const scale = Math.max(0.85, Math.min(1.2, spacing / 90))
  const bottomY = Math.min(BOTTOM_Y, 380 + (lanes - 1) * spacing + 120)

  // Lanes are fixed per racer, so the lane never reveals who is ahead.
  const top = ranked.slice(0, lanes)
  const inTop = new Set(top.map((r) => r.id))
  for (const id of Object.keys(tweens.lane)) {
    if (!inTop.has(id)) delete tweens.lane[id] // dropped out of the top lanes
  }
  const used = new Set(Object.values(tweens.lane))
  for (const r of top) {
    if (tweens.lane[r.id] !== undefined) continue
    // Newcomer: take a free lane chosen by his id, not by his rank.
    const free: number[] = []
    for (let l = 0; l < lanes; l++) if (!used.has(l)) free.push(l)
    const lane = free[Math.floor(hash(r.id) * free.length) % free.length]
    tweens.lane[r.id] = lane
    used.add(lane)
  }
  for (const r of ranked) {
    const lane = tweens.lane[r.id]
    if (lane !== undefined) tweens.y[r.id] = bottomY - lane * spacing
    const target = lane !== undefined ? 1 : 0
    const cur = tweens.alpha[r.id] ?? 0
    tweens.alpha[r.id] = cur + (target - cur) * Math.min(1, dt * 8)
  }

  const finished = elapsed >= plan.durationSec
  const moving = elapsed > 0 && !finished

  const rankOf: Record<string, number> = {}
  ranked.forEach((r, i) => (rankOf[r.id] = i + 1))

  // Draw back to front: higher on screen first.
  const visible = ranked
    .filter((r) => (tweens.alpha[r.id] ?? 0) > 0.02)
    .sort((a, b) => tweens.y[a.id] - tweens.y[b.id])

  for (const r of visible) {
    if (r.id === state.hideId) continue
    const y = tweens.y[r.id]
    const x = START_X + r.p * (FINISH_X - START_X)
    const phase = elapsed * 10 + hash(r.id) * 6
    const accent = ACCENTS[Math.floor(hash(r.id) * ACCENTS.length) % ACCENTS.length]
    ctx.globalAlpha = tweens.alpha[r.id]
    drawRacer(ctx, slot[r.id], accent, x, y, scale, phase, rankOf[r.id], moving)
    drawBubble(
      ctx,
      names[r.id] ?? '?',
      x - 72 * scale,
      y - 96 * scale,
      finished && r.id === plan.winnerId
    )
    ctx.globalAlpha = 1
  }

  // With many racers only 8 have a lane, so show everyone on a thin strip.
  if (ids.length > lanes) {
    ctx.fillStyle = 'rgba(17,40,80,0.18)'
    roundRect(ctx, START_X - 20, H - 16, FINISH_X - START_X + 40, 10, 5)
    ctx.fill()
    ranked.forEach((r, i) => {
      ctx.fillStyle = i < lanes ? '#d62828' : '#4a6fa5'
      circle(ctx, START_X + r.p * (FINISH_X - START_X), H - 11, 4.5)
    })
  }
}