'use client'

import { useEffect, useRef } from 'react'
import { H, W, createTweens, drawScene } from '@/lib/drawTrack'
import { drawFinale } from '@/lib/finale'
import { loadLogo } from '@/lib/logo'
import type { Logo } from '@/lib/logo'
import type { RacePlan } from '@/lib/types'

// Save the sponsor logo as public/united-logo.png. Until it exists, text is shown instead.
const LOGO_URL = '/united-logo.png'

interface Props {
  plan: RacePlan
  startLocal: number // when the race starts, in this browser's clock (ms)
  names: Record<string, string>
}

export default function RaceCanvas({ plan, startLocal, names }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tweens = useRef(createTweens())
  const logo = useRef<Logo | null>(null)

  useEffect(() => {
    let cancelled = false
    loadLogo(LOGO_URL).then((loaded) => {
      if (!cancelled) logo.current = loaded
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let last = performance.now()

    const frame = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000)
      last = t
      // The clock decides where everyone is, never a frame counter.
      const elapsed = (Date.now() - startLocal) / 1000
      const finished = elapsed >= plan.durationSec
      drawScene(ctx, {
        plan,
        names,
        elapsed,
        dt,
        tweens: tweens.current,
        logo: logo.current,
        hideId: finished ? plan.winnerId : undefined,
      })
      if (finished) {
        drawFinale(ctx, {
          plan,
          name: names[plan.winnerId] ?? '?',
          t: elapsed - plan.durationSec,
          y: tweens.current.y[plan.winnerId],
        })
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [plan, startLocal, names])

  return <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full" />
}