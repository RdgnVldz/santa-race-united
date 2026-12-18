'use client'

import { useEffect, useMemo, useState } from 'react'
import RaceCanvas from '@/components/RaceCanvas'
import type { PublicParticipant, RacePlan } from '@/lib/types'
import { isMuted, setMuted } from '@/lib/music'
import { FINALE_SEC } from '@/lib/finale'

interface Props {
  plan: RacePlan
  startLocal: number // when the race starts, in this browser's clock (ms)
  participants: PublicParticipant[]
  canStartNew: boolean
  onNewRace: () => void
}

function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

export default function RaceView({
  plan,
  startLocal,
  participants,
  canStartNew,
  onNewRace,
}: Props) {
  const [now, setNow] = useState<number | null>(null)
  const [muted, setMutedState] = useState(() => isMuted())

  // Only the text overlays use this 10 times a second. The canvas runs its own loop.
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 100)
    return () => clearInterval(id)
  }, [])

  const names = useMemo(
    () => Object.fromEntries(participants.map((p) => [p.id, p.name])),
    [participants]
  )

  if (now === null) return null

  const elapsed = (now - startLocal) / 1000
  const showCard = elapsed >= plan.durationSec + FINALE_SEC
  const winnerName = names[plan.winnerId] ?? '?'
  const timeLeft = elapsed < 0 ? plan.durationSec : plan.durationSec - elapsed

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b1d3a]">
      <div
        className="relative overflow-hidden"
        style={{
          width: 'min(100vw, 177.78vh)',
          aspectRatio: '16 / 9',
          containerType: 'inline-size',
        }}
      >
        <RaceCanvas plan={plan} startLocal={startLocal} names={names} />

        <div
          className="absolute left-[2%] top-[2%] font-bold text-slate-700"
          style={{ fontSize: '2cqw' }}
        >
          Race #{plan.raceNumber}
        </div>

        <div
          className="absolute left-1/2 top-[1%] -translate-x-1/2 font-bold text-slate-900"
          style={{ fontSize: '8cqw', lineHeight: 1 }}
        >
          {formatTime(timeLeft)}
        </div>

        <button
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          className="absolute bottom-[3%] left-[2%] rounded-full bg-black/30 text-white hover:bg-black/50"
          style={{ fontSize: '2.4cqw', padding: '0.5cqw 1.2cqw' }}
        >
          {muted ? '🔇' : '🔊'}
        </button>

        {elapsed < 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div
              className="flex items-center justify-center rounded-full bg-black/40 font-bold text-white"
              style={{ width: '16cqw', height: '16cqw', fontSize: '10cqw' }}
            >
              {Math.ceil(-elapsed)}
            </div>
          </div>
        )}

        {showCard && (
          <div
            className="absolute left-[3%] top-[34%] flex w-[36%] flex-col items-center gap-[1.5cqw] rounded-3xl bg-white/95 text-center shadow-xl"
            style={{ padding: '2cqw' }}
          >
            <div style={{ fontSize: '6cqw', lineHeight: 1 }}>🏆</div>
            <div
              className="break-words font-bold text-slate-900"
              style={{ fontSize: '4cqw', lineHeight: 1.1 }}
            >
              {winnerName} wins!
            </div>
            <button
              onClick={onNewRace}
              disabled={!canStartNew}
              className="rounded-xl bg-green-600 font-bold text-white hover:bg-green-500 disabled:opacity-40"
              style={{ fontSize: '1.8cqw', padding: '0.8cqw 2.5cqw' }}
            >
              New race
            </button>
          </div>
        )}
      </div>
    </main>
  )
}