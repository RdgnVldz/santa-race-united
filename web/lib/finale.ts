import { ACCENTS, drawRacer } from './characters'
import { FINISH_X, H, W, hash } from './drawTrack'
import type { RacePlan } from './types'

type Ctx = CanvasRenderingContext2D

// Seconds after the finish until the winner card appears (sleigh has left by then).
export const FINALE_SEC = 5.5

const LAND = 2.6 // sleigh has slowed down next to the winner
const DEPART = 3.2 // winner is aboard, sleigh speeds off

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const easeOut = (u: number) => 1 - Math.pow(1 - clamp01(u), 3)
const frac = (v: number) => v - Math.floor(v)

const COLORS = ['#e63946', '#ffd23f', '#2e9c4a', '#1d6fd1', '#ffffff', '#f08a00', '#e83e8c']

// Stateless: every piece's position is a function of time, so there is nothing to store.
function drawConfetti(ctx: Ctx, t: number) {
  for (let i = 0; i < 160; i++) {
    const r1 = frac(Math.sin(i * 12.9898) * 43758.5453)
    const r2 = frac(Math.sin(i * 78.233) * 12345.678)
    const r3 = frac(Math.sin(i * 39.425) * 98765.4321)
    const delay = r1 * 1.2
    if (t < delay) continue
    const fall = t - delay
    const y = ((fall * (160 + r2 * 220)) % (H + 80)) - 40
    const x = r3 * W + Math.sin(fall * 3 + i) * 40
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(t * (r2 - 0.5) * 16 + i)
    ctx.fillStyle = COLORS[i % COLORS.length]
    ctx.fillRect(-6, -3, 12, 6)
    ctx.restore()
  }
}

function sleighBody(ctx: Ctx) {
  ctx.fillStyle = '#c1121f'
  ctx.beginPath()
  ctx.moveTo(-125, -92)
  ctx.quadraticCurveTo(-130, -34, -95, -32)
  ctx.lineTo(75, -32)
  ctx.quadraticCurveTo(138, -36, 136, -104)
  ctx.quadraticCurveTo(112, -70, 70, -68)
  ctx.lineTo(-100, -68)
  ctx.quadraticCurveTo(-112, -72, -125, -92)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#ffd23f'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(-100, -68)
  ctx.lineTo(70, -68)
  ctx.stroke()
}

// (x, y) is the middle of the runners on the ground.
function drawSleigh(ctx: Ctx, x: number, y: number, part: 'back' | 'front') {
  ctx.save()
  ctx.translate(x, y)
  if (part === 'back') {
    ctx.strokeStyle = '#d4a017'
    ctx.lineWidth = 8
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-120, -8)
    ctx.lineTo(100, -8)
    ctx.quadraticCurveTo(140, -8, 130, -48)
    ctx.stroke()
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(-70, -8)
    ctx.lineTo(-70, -34)
    ctx.moveTo(50, -8)
    ctx.lineTo(50, -34)
    ctx.stroke()
    sleighBody(ctx)
    // sack of presents on the back
    ctx.fillStyle = '#d3aa6d'
    ctx.beginPath()
    ctx.arc(-90, -92, 30, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#2e9c4a'
    ctx.fillRect(-60, -98, 30, 30)
    ctx.fillStyle = '#ffd23f'
    ctx.fillRect(-48, -98, 6, 30)
  } else {
    // drawn over the winner's legs, so he looks seated inside
    sleighBody(ctx)
  }
  ctx.restore()
}

function drawDeer(ctx: Ctx, x: number, y: number, phase: number) {
  ctx.save()
  ctx.translate(x, y)
  const kick = Math.sin(phase)
  ctx.strokeStyle = '#5b3a1a'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  for (const [lx, k] of [[-28, kick], [-14, -kick], [22, -kick], [36, kick]]) {
    ctx.beginPath()
    ctx.moveTo(lx, -34)
    ctx.lineTo(lx + k * 14, -4 - Math.max(0, -k) * 10)
    ctx.stroke()
  }
  ctx.fillStyle = '#a86a32'
  ctx.beginPath()
  ctx.ellipse(0, -50, 48, 24, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#a86a32'
  ctx.lineWidth = 16
  ctx.beginPath()
  ctx.moveTo(34, -58)
  ctx.lineTo(52, -78)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(56, -82, 18, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f3dcb5'
  ctx.beginPath()
  ctx.ellipse(70, -78, 10, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e11d2e'
  ctx.beginPath()
  ctx.arc(78, -80, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1c1c1c'
  ctx.beginPath()
  ctx.arc(60, -88, 2.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#d9b382'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(50, -98)
  ctx.lineTo(42, -128)
  ctx.moveTo(52, -98)
  ctx.lineTo(62, -130)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(-48, -56, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawWinnerLabel(ctx: Ctx, text: string, x: number, y: number) {
  ctx.save()
  ctx.font = 'bold 56px Arial, sans-serif'
  let label = text
  while (ctx.measureText(label).width > 600 && label.length > 3) label = label.slice(0, -2)
  if (label !== text) label = `${label}…`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 12
  ctx.strokeStyle = '#7a5a00'
  ctx.strokeText(`🏆 ${label}`, x, y)
  ctx.fillStyle = '#ffe27a'
  ctx.fillText(`🏆 ${label}`, x, y)
  ctx.restore()
}

export interface FinaleState {
  plan: RacePlan
  name: string
  t: number // seconds since the race finished
  y?: number // the winner's lane height on screen
}

export function drawFinale(ctx: Ctx, { plan, name, t, y }: FinaleState) {
  const wx = FINISH_X
  const wy = y ?? 800
  const slot = Object.keys(plan.paths).indexOf(plan.winnerId)
  const accent = ACCENTS[Math.floor(hash(plan.winnerId) * ACCENTS.length) % ACCENTS.length]

  // Sleigh: swoops in, slows down beside the winner, then accelerates away.
  const landX = wx - 70
  let sx: number
  let sy: number
  if (t < LAND) {
    const u = easeOut((t - 0.3) / (LAND - 0.3))
    sx = -700 + (landX + 700) * u
    sy = wy - 300 * (1 - u)
  } else {
    const d = Math.max(0, t - DEPART)
    sx = landX + 0.5 * 900 * d * d
    sy = wy - 0.5 * 350 * d * d
  }

  // Winner: stands at the line, jumps onto the seat, then rides along.
  let px = wx
  let py = wy
  let scale = 1.1
  let moving = false
  if (t >= LAND) {
    const u = clamp01((t - LAND) / (DEPART - LAND))
    const seatX = sx - 20
    const seatY = sy - 52
    px = wx + (seatX - wx) * u
    py = wy + (seatY - wy) * u - Math.sin(Math.PI * u) * 110
    scale = 1.1 - 0.3 * u
    moving = u < 1
  }

  drawConfetti(ctx, t)
  drawSleigh(ctx, sx, sy, 'back')
  drawRacer(ctx, slot, accent, px, py, scale, t * 10, 1, moving)
  drawSleigh(ctx, sx, sy, 'front')

  // reindeer in front, joined to the sleigh by a rope
  const d1 = sx + 230
  const d2 = sx + 370
  ctx.strokeStyle = '#7a4a21'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(sx + 130, sy - 70)
  ctx.lineTo(d1, sy - 56)
  ctx.lineTo(d2, sy - 56)
  ctx.stroke()
  drawDeer(ctx, d1, sy, t * 14)
  drawDeer(ctx, d2, sy, t * 14 + 1.5)

  drawWinnerLabel(ctx, name, px, py - 160 * scale - 20)
}