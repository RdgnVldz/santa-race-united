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

function disc(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
  ctx.fill()
}

function eyes(ctx: Ctx, y: number, gap = 7, r = 2.2, color = '#1c1c1c') {
  ctx.fillStyle = color
  disc(ctx, -gap, y, r)
  disc(ctx, gap, y, r)
}

function cheeks(ctx: Ctx, y: number, gap = 12) {
  ctx.fillStyle = 'rgba(244,120,130,0.55)'
  disc(ctx, -gap, y, 3.2)
  disc(ctx, gap, y, 3.2)
}

function smile(ctx: Ctx, y: number, w = 6, color = '#7a2c2c') {
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, y, w, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
}

// A swinging arm: shoulder at (sx, sy), rotated by `angle`.
function arm(
  ctx: Ctx,
  sx: number,
  sy: number,
  angle: number,
  sleeve: string,
  hand: string,
  len = 28
) {
  ctx.save()
  ctx.translate(sx, sy)
  ctx.rotate(angle)
  ctx.fillStyle = sleeve
  roundRect(ctx, -8, 0, 16, len, 8)
  ctx.fill()
  ctx.fillStyle = hand
  disc(ctx, 0, len + 3, 8.5)
  ctx.restore()
}

// Two feet that step back and forth.
function feetPair(
  ctx: Ctx,
  swing: number,
  fill: string,
  opts: { toe?: boolean; flat?: boolean; stroke?: string } = {}
) {
  const draw = (cx: number, lift: number) => {
    ctx.fillStyle = fill
    if (opts.flat) {
      ellipse(ctx, cx + 4, -6 - lift, 17, 7)
      if (opts.stroke) {
        ctx.strokeStyle = opts.stroke
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(cx + 4, -6 - lift, 17, 7, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      return
    }
    roundRect(ctx, cx - 12, -16 - lift, 28, 16, 6)
    ctx.fill()
    if (opts.stroke) {
      ctx.strokeStyle = opts.stroke
      ctx.lineWidth = 2
      ctx.stroke()
    }
    if (opts.toe) {
      // curled elf toe
      ctx.beginPath()
      ctx.moveTo(cx + 14, -16 - lift)
      ctx.quadraticCurveTo(cx + 30, -18 - lift, cx + 28, -30 - lift)
      ctx.quadraticCurveTo(cx + 22, -22 - lift, cx + 12, -8 - lift)
      ctx.closePath()
      ctx.fill()
    }
  }
  draw(-14 + swing * 14, Math.max(0, -swing) * 9)
  draw(14 - swing * 14, Math.max(0, swing) * 9)
}

export interface Character {
  name: string
  feet: (ctx: Ctx, swing: number) => void
  body: (ctx: Ctx, swing: number, accent: string) => void
}

// ---------------------------------------------------------------- Santa
const santa: Character = {
  name: 'Santa',
  feet: (ctx, swing) => feetPair(ctx, swing, '#1c1c1c'),
  body: (ctx, swing) => {
    ctx.fillStyle = '#d62828'
    roundRect(ctx, -27, -72, 54, 58, 20)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, -27, -20, 54, 8, 4)
    ctx.fill()
    ctx.fillStyle = '#1c1c1c'
    ctx.fillRect(-27, -44, 54, 9)
    ctx.fillStyle = '#ffd23f'
    ctx.fillRect(-7, -46, 14, 13)
    ctx.fillStyle = '#d62828'
    ctx.fillRect(-3, -42, 6, 5)
    arm(ctx, 18, -62, -swing * 0.7, '#d62828', '#ffffff')

    ctx.fillStyle = '#f8d3b0'
    disc(ctx, 0, -90, 18)
    ctx.fillStyle = '#ffffff'
    ellipse(ctx, 0, -78, 17, 13)
    ellipse(ctx, -7, -85, 9, 5, 0.3)
    ellipse(ctx, 7, -85, 9, 5, -0.3)
    ctx.fillStyle = '#f2a28b'
    disc(ctx, 0, -89, 4.5)
    eyes(ctx, -97)
    cheeks(ctx, -91)

    ctx.fillStyle = '#d62828'
    ctx.beginPath()
    ctx.moveTo(-20, -104)
    ctx.quadraticCurveTo(-18, -128, 8, -132)
    ctx.quadraticCurveTo(28, -132, 36, -116)
    ctx.lineTo(20, -104)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, -22, -110, 44, 12, 6)
    ctx.fill()
    disc(ctx, 36, -115, 7.5)
  },
}

// ---------------------------------------------------------------- Mrs. Claus
const missus: Character = {
  name: 'Mrs. Claus',
  feet: (ctx, swing) => feetPair(ctx, swing, '#5a3a2a'),
  body: (ctx, swing) => {
    ctx.fillStyle = '#b5243a'
    roundRect(ctx, -27, -72, 54, 58, 20)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, -15, -64, 30, 44, 10)
    ctx.fill()
    ctx.fillStyle = '#2e9c4a'
    ctx.fillRect(-15, -44, 30, 6)
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, -27, -20, 54, 8, 4)
    ctx.fill()
    arm(ctx, 18, -62, -swing * 0.7, '#b5243a', '#ffffff')

    // grey hair behind the face, plus a bun
    ctx.fillStyle = '#e4e4ec'
    disc(ctx, 0, -94, 22)
    disc(ctx, 0, -120, 11)
    ctx.fillStyle = '#2e9c4a'
    ctx.beginPath()
    ctx.moveTo(-7, -112)
    ctx.lineTo(0, -118)
    ctx.lineTo(7, -112)
    ctx.lineTo(0, -108)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#f8d3b0'
    disc(ctx, 0, -90, 17)
    // fringe
    ctx.fillStyle = '#e4e4ec'
    ellipse(ctx, -8, -103, 11, 6, 0.4)
    ellipse(ctx, 8, -103, 11, 6, -0.4)
    // glasses
    ctx.strokeStyle = '#555555'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(-7, -92, 5.5, 0, Math.PI * 2)
    ctx.arc(7, -92, 5.5, 0, Math.PI * 2)
    ctx.moveTo(-1.5, -92)
    ctx.lineTo(1.5, -92)
    ctx.stroke()
    eyes(ctx, -92, 7, 1.8)
    cheeks(ctx, -85, 11)
    smile(ctx, -86, 5.5)
  },
}

// ---------------------------------------------------------------- Elf
const elf: Character = {
  name: 'Elf',
  feet: (ctx, swing) => feetPair(ctx, swing, '#c0392b', { toe: true }),
  body: (ctx, swing, accent) => {
    ctx.fillStyle = '#2e9c4a'
    roundRect(ctx, -25, -70, 50, 56, 18)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    for (let i = -20; i < 22; i += 10) {
      ctx.beginPath()
      ctx.moveTo(i, -70)
      ctx.lineTo(i + 5, -62)
      ctx.lineTo(i + 10, -70)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = '#7a4a21'
    ctx.fillRect(-25, -42, 50, 8)
    ctx.fillStyle = '#ffd23f'
    ctx.fillRect(-6, -44, 12, 12)
    arm(ctx, 17, -62, -swing * 0.7, '#2e9c4a', '#f8d3b0')

    ctx.fillStyle = '#f8d3b0'
    // pointy ears
    ctx.beginPath()
    ctx.moveTo(-14, -92)
    ctx.lineTo(-33, -104)
    ctx.lineTo(-15, -80)
    ctx.closePath()
    ctx.moveTo(14, -92)
    ctx.lineTo(33, -104)
    ctx.lineTo(15, -80)
    ctx.closePath()
    ctx.fill()
    disc(ctx, 0, -90, 17)
    eyes(ctx, -92, 6.5, 2.3)
    cheeks(ctx, -85, 11)
    smile(ctx, -88, 7)

    // tall hat that flops to the side, with a bell
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.moveTo(-18, -100)
    ctx.quadraticCurveTo(-12, -135, 18, -140)
    ctx.quadraticCurveTo(34, -142, 38, -128)
    ctx.quadraticCurveTo(14, -128, 16, -100)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, -20, -106, 40, 9, 4)
    ctx.fill()
    ctx.fillStyle = '#ffd23f'
    disc(ctx, 38, -126, 6.5)
  },
}

// ---------------------------------------------------------------- Reindeer
const reindeer: Character = {
  name: 'Reindeer',
  feet: (ctx, swing) => feetPair(ctx, swing, '#5b3a1a'),
  body: (ctx, swing, accent) => {
    ctx.fillStyle = '#a86a32'
    roundRect(ctx, -25, -70, 50, 56, 18)
    ctx.fill()
    ctx.fillStyle = '#f3dcb5'
    ellipse(ctx, 0, -40, 14, 20)
    arm(ctx, 17, -62, -swing * 0.7, '#a86a32', '#5b3a1a')

    // antlers
    ctx.strokeStyle = '#d9b382'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-9, -104)
    ctx.lineTo(-17, -128)
    ctx.moveTo(-14, -117)
    ctx.lineTo(-27, -122)
    ctx.moveTo(-16, -126)
    ctx.lineTo(-8, -138)
    ctx.moveTo(9, -104)
    ctx.lineTo(17, -128)
    ctx.moveTo(14, -117)
    ctx.lineTo(27, -122)
    ctx.moveTo(16, -126)
    ctx.lineTo(8, -138)
    ctx.stroke()

    ctx.fillStyle = '#a86a32'
    ellipse(ctx, -17, -100, 7, 11, -0.5)
    ellipse(ctx, 17, -100, 7, 11, 0.5)
    disc(ctx, 0, -90, 18)
    ctx.fillStyle = '#f3dcb5'
    ellipse(ctx, 0, -83, 12, 9)
    ctx.fillStyle = '#e11d2e'
    disc(ctx, 0, -86, 6.5)
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    disc(ctx, -2, -88, 1.8)
    eyes(ctx, -97, 8, 2.4)

    // harness with a bell
    ctx.fillStyle = accent
    roundRect(ctx, -18, -72, 36, 7, 3)
    ctx.fill()
    ctx.fillStyle = '#ffd23f'
    disc(ctx, 0, -64, 5)
  },
}

// ---------------------------------------------------------------- Snowman
const snowman: Character = {
  name: 'Snowman',
  feet: (ctx, swing) => feetPair(ctx, swing, '#2a2a2a', { flat: true }),
  body: (ctx, swing, accent) => {
    // stick arms
    ctx.strokeStyle = '#6b4423'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    const a = -swing * 0.7
    ctx.beginPath()
    ctx.moveTo(24, -52)
    ctx.lineTo(24 + Math.cos(a - 0.3) * 30, -52 + Math.sin(a + 0.9) * 30 + 6)
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#b9cad8'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, -34, 32, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#2a2a2a'
    disc(ctx, 0, -48, 3.5)
    disc(ctx, 0, -36, 3.5)
    disc(ctx, 0, -24, 3.5)

    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(0, -86, 23, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // scarf
    ctx.fillStyle = accent
    roundRect(ctx, -22, -70, 44, 10, 5)
    ctx.fill()
    roundRect(ctx, -26, -64, 10, 24 + swing * 3, 4)
    ctx.fill()

    // face
    ctx.fillStyle = '#ff8c1a'
    ctx.beginPath()
    ctx.moveTo(2, -88)
    ctx.lineTo(24, -83)
    ctx.lineTo(2, -80)
    ctx.closePath()
    ctx.fill()
    eyes(ctx, -95, 8, 2.6, '#222222')
    ctx.fillStyle = '#222222'
    for (let i = -2; i <= 2; i++) disc(ctx, i * 4.5, -76 + Math.abs(i) * 0.8, 1.5)

    // top hat
    ctx.fillStyle = '#222222'
    ellipse(ctx, 0, -106, 22, 5)
    roundRect(ctx, -14, -131, 28, 27, 3)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.fillRect(-14, -113, 28, 6)
  },
}

// ---------------------------------------------------------------- Gingerbread
const gingerbread: Character = {
  name: 'Gingerbread',
  feet: (ctx, swing) => feetPair(ctx, swing, '#c47b3b', { stroke: '#a35f27' }),
  body: (ctx, swing) => {
    ctx.fillStyle = '#c47b3b'
    ctx.strokeStyle = '#a35f27'
    ctx.lineWidth = 2.5
    roundRect(ctx, -24, -70, 48, 56, 16)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let x = -22; x <= 22; x += 6) ctx.lineTo(x, -20 + (x % 12 === 0 ? 0 : 5))
    ctx.stroke()
    const buttons = ['#d62828', '#2e9c4a', '#d62828']
    buttons.forEach((c, i) => {
      ctx.fillStyle = c
      disc(ctx, 0, -56 + i * 11, 4.2)
    })
    arm(ctx, 18, -62, -swing * 0.7, '#c47b3b', '#c47b3b')

    ctx.fillStyle = '#c47b3b'
    ctx.strokeStyle = '#a35f27'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(0, -90, 19, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    eyes(ctx, -94, 7, 2.6, '#ffffff')
    ctx.fillStyle = 'rgba(255,255,255,0.0)'
    cheeks(ctx, -86, 12)
    smile(ctx, -88, 7, '#ffffff')
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(-10, -106)
    ctx.quadraticCurveTo(0, -112, 10, -106)
    ctx.stroke()
  },
}

// ---------------------------------------------------------------- Penguin
const penguin: Character = {
  name: 'Penguin',
  feet: (ctx, swing) => feetPair(ctx, swing, '#ff9f1c', { flat: true }),
  body: (ctx, swing, accent) => {
    // flipper behind
    ctx.save()
    ctx.translate(26, -58)
    ctx.rotate(-swing * 0.7 + 0.3)
    ctx.fillStyle = '#232a33'
    ellipse(ctx, 0, 14, 8, 20)
    ctx.restore()

    ctx.fillStyle = '#232a33'
    ellipse(ctx, 0, -48, 29, 40)
    ctx.fillStyle = '#ffffff'
    ellipse(ctx, 2, -42, 19, 31)
    ctx.fillStyle = '#232a33'
    disc(ctx, 0, -90, 21)
    ctx.fillStyle = '#ffffff'
    ellipse(ctx, 0, -86, 15, 14)
    ctx.fillStyle = '#ff9f1c'
    ctx.beginPath()
    ctx.moveTo(2, -88)
    ctx.lineTo(18, -84)
    ctx.lineTo(2, -79)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    disc(ctx, -6, -94, 4.5)
    disc(ctx, 7, -94, 4.5)
    ctx.fillStyle = '#111111'
    disc(ctx, -5, -94, 2.2)
    disc(ctx, 8, -94, 2.2)

    // scarf
    ctx.fillStyle = accent
    roundRect(ctx, -22, -72, 44, 9, 4)
    ctx.fill()
    roundRect(ctx, -26, -66, 9, 20 + swing * 3, 4)
    ctx.fill()

    // knit beanie
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(0, -100, 18, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, -19, -104, 38, 8, 4)
    ctx.fill()
    disc(ctx, 0, -120, 6)
  },
}

// ---------------------------------------------------------------- Polar bear
const bear: Character = {
  name: 'Polar bear',
  feet: (ctx, swing) => feetPair(ctx, swing, '#f7fbff', { flat: true, stroke: '#b6c9da' }),
  body: (ctx, swing, accent) => {
    ctx.fillStyle = '#f7fbff'
    ctx.strokeStyle = '#b6c9da'
    ctx.lineWidth = 3
    roundRect(ctx, -26, -70, 52, 56, 20)
    ctx.fill()
    ctx.stroke()
    arm(ctx, 18, -62, -swing * 0.7, '#f7fbff', '#f7fbff')

    ctx.fillStyle = '#f7fbff'
    ctx.beginPath()
    ctx.arc(-15, -106, 8, 0, Math.PI * 2)
    ctx.arc(15, -106, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#f4b6bd'
    disc(ctx, -15, -106, 3.8)
    disc(ctx, 15, -106, 3.8)

    ctx.fillStyle = '#f7fbff'
    ctx.beginPath()
    ctx.arc(0, -90, 21, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#e8f1f8'
    ctx.beginPath()
    ctx.ellipse(0, -83, 11, 8.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#1f1f1f'
    ellipse(ctx, 0, -87, 4.5, 3.2)
    eyes(ctx, -96, 9, 2.4)

    // scarf
    ctx.fillStyle = accent
    roundRect(ctx, -24, -71, 48, 10, 5)
    ctx.fill()
    roundRect(ctx, -28, -65, 10, 24 + swing * 3, 4)
    ctx.fill()
  },
}

export const CHARACTERS: Character[] = [
  santa,
  elf,
  snowman,
  reindeer,
  penguin,
  gingerbread,
  bear,
  missus,
]

export const ACCENTS = ['#d62828', '#1d6fd1', '#2e9c4a', '#8e44ad', '#f08a00', '#e83e8c']

// Draws one racer with his sack. (x, y) is the middle of his feet.
export function drawRacer(
  ctx: Ctx,
  kind: number,
  accent: string,
  x: number,
  y: number,
  scale: number,
  phase: number,
  rank: number,
  moving: boolean
) {
  const character = CHARACTERS[kind % CHARACTERS.length]
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)

  ctx.fillStyle = 'rgba(60,90,120,0.22)'
  ellipse(ctx, 0, 2, 44, 9)

  const swing = moving ? Math.sin(phase) : 0
  const bob = moving ? -Math.abs(Math.sin(phase)) * 7 : 0

  character.feet(ctx, swing)
  ctx.translate(0, bob)

  // sack on the back with the current rank
  ctx.fillStyle = '#d3aa6d'
  disc(ctx, -46, -48, 27)
  ctx.strokeStyle = '#a98048'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(-46, -48, 27, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#c0392b'
  ctx.beginPath()
  ctx.moveTo(-34, -74)
  ctx.lineTo(-22, -66)
  ctx.lineTo(-30, -58)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#2a2a2a'
  ctx.font = 'bold 30px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(rank), -46, -46)

  character.body(ctx, swing, accent)
  ctx.restore()
}