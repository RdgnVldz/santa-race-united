'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { getSessions } from '@/lib/sessions'
import type { RoomSummary } from '@/lib/types'

const SERVER = process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:4000'
const STATUS = { lobby: 'Waiting for players', racing: 'Racing', finished: 'Race finished' }

function ago(ms: number) {
  const m = Math.floor((Date.now() - ms) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`
}

export default function Home() {
  const [rooms, setRooms] = useState<RoomSummary[]>([])
  const [mine, setMine] = useState<string[]>([])
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    setMine(getSessions().map((s) => s.code))
    let stop = false
    async function load() {
      try {
        const res = await fetch(`${SERVER}/rooms`)
        const data = (await res.json()) as RoomSummary[]
        if (!stop) {
          setRooms(data)
          setOffline(false)
        }
      } catch {
        if (!stop) setOffline(true)
      }
    }
    load()
    const id = setInterval(load, 5000)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [])

  return (
    <main className="flex min-h-screen flex-col items-center gap-8 bg-[#0b1d3a] p-8 text-white">
      <h1 className="text-5xl font-bold">🎅 UN - Santa Race</h1>
      <Link
        href="/host"
        className="rounded-xl bg-red-600 px-8 py-4 text-xl font-semibold hover:bg-red-500"
      >
        Host a new race
      </Link>

      <section className="w-full max-w-2xl">
        <h2 className="mb-3 text-2xl font-semibold">Rooms</h2>
        {offline && (
          <p className="mb-3 rounded-lg bg-yellow-400/20 p-3 text-yellow-200">
            The server isn’t reachable right now. Rooms you created on this device are
            shown below and will work again once it is back.
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {offline
            ? mine.map((code) => (
                <li key={code} className="flex items-center justify-between rounded-xl bg-white/10 p-4">
                  <span className="text-3xl font-bold tracking-widest">{code}</span>
                  <Link href={`/host?room=${code}`} className="rounded-lg bg-green-600 px-4 py-2 font-semibold">
                    Open as host
                  </Link>
                </li>
              ))
            : rooms.map((r) => (
                <li key={r.code} className="flex items-center justify-between gap-4 rounded-xl bg-white/10 p-4">
                  <div>
                    <p className="text-3xl font-bold tracking-widest">{r.code}</p>
                    <p className="text-sm text-blue-200">
                      {STATUS[r.status]} · Race #{r.raceNumber} · {r.players} players ·{' '}
                      {ago(r.lastActivityAt)}
                    </p>
                    {r.lastWinner && (
                      <p className="text-sm text-yellow-300">Last winner: 🏆 {r.lastWinner}</p>
                    )}
                  </div>
                  {mine.includes(r.code) ? (
                    <Link href={`/host?room=${r.code}`} className="rounded-lg bg-green-600 px-4 py-2 font-semibold">
                      Open as host
                    </Link>
                  ) : (
                    <Link href={`/join/${r.code}`} className="rounded-lg bg-white/20 px-4 py-2 font-semibold">
                      Join
                    </Link>
                  )}
                </li>
              ))}
        </ul>
        {!offline && rooms.length === 0 && <p className="text-blue-200">No rooms yet.</p>}
      </section>
    </main>
  )
}