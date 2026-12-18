'use client'

import { Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'next/navigation'
import { getSocket } from '@/lib/socket'
import type { Ack, LobbyState } from '@/lib/types'
import Winners from '@/components/Winners'

type Phase = 'loading' | 'form' | 'joined' | 'removed'
type JoinAck = Ack<{ participantId: string; token: string; name: string; state: LobbyState }>

function JoinContent() {
  const { code: rawCode } = useParams<{ code: string }>()
  const code = String(rawCode).toUpperCase()
  const storageKey = `santa-player-${code}`

  const [phase, setPhase] = useState<Phase>('loading')
  const [name, setName] = useState('')
  const [myName, setMyName] = useState('')
  const [lobby, setLobby] = useState<LobbyState | null>(null)
  const [error, setError] = useState('')
  const [won, setWon] = useState(false)

  useEffect(() => {
    const socket = getSocket()

    // Runs on every (re)connect: reattach with the saved token if we have one.
    function rejoin() {
      const token = localStorage.getItem(storageKey)
      if (!token) {
        setPhase((p) => (p === 'loading' ? 'form' : p))
        return
      }
      socket.emit('room:join', { code, token }, (res: JoinAck) => {
        if (res.ok) {
          setMyName(res.name)
          setLobby(res.state)
          setPhase('joined')
        } else {
          localStorage.removeItem(storageKey)
          setError(res.error)
          setPhase('form')
        }
      })
    }

    const onLobby = (state: LobbyState) => setLobby(state)
    const onRemoved = (info?: { reason?: string }) => {
      setWon(info?.reason === 'won')
      localStorage.removeItem(storageKey)
      setPhase('removed')
    }

    socket.on('connect', rejoin)
    socket.on('lobby:update', onLobby)
    socket.on('participant:removed', onRemoved)
    if (socket.connected) rejoin()

    return () => {
      socket.off('connect', rejoin)
      socket.off('lobby:update', onLobby)
      socket.off('participant:removed', onRemoved)
    }
  }, [code, storageKey])

  function handleJoin(e: FormEvent) {
    e.preventDefault()
    setError('')
    getSocket().emit('room:join', { code, name }, (res: JoinAck) => {
      if (res.ok) {
        localStorage.setItem(storageKey, res.token)
        setMyName(res.name)
        setLobby(res.state)
        setPhase('joined')
      } else {
        setError(res.error)
      }
    })
  }

  const shell =
    'flex min-h-screen flex-col items-center justify-center gap-5 bg-[#0b1d3a] p-6 text-center text-white'

  if (phase === 'loading') {
    return <main className={shell}>Connecting…</main>
  }

  if (phase === 'removed') {
    return (
      <main className={shell}>
        {won ? (
          <>
            <p className="text-6xl">🏆</p>
            <p className="text-3xl font-bold">You won, {myName}!</p>
            <p className="text-blue-200">
              Winners sit out the next race. Scan the QR again to join later.
            </p>
          </>
        ) : (
          <>
            <p className="text-2xl">You were removed from this race.</p>
            <p className="text-blue-200">Ask the host if this was a mistake.</p>
          </>
        )}
        {lobby && <Winners history={lobby.history} />}
      </main>
    )
  }

  if (phase === 'joined') {
    return (
      <main className={shell}>
        <p className="text-6xl">🎅</p>
        <h1 className="text-3xl font-bold">You’re in, {myName}!</h1>
        <p className="text-blue-200">Watch the big screen. The race starts soon.</p>
        {lobby && (
          <p className="rounded-full bg-white/10 px-4 py-2">
            {lobby.participants.length} players ready · Room {lobby.code}
          </p>
        )}
        {lobby && <Winners history={lobby.history} />}
      </main>
    )
  }

  return (
    <main className={shell}>
      <p className="text-6xl">🎅</p>
      <h1 className="text-3xl font-bold">Join the race</h1>
      <p className="text-blue-200">Room {code}</p>
      <form onSubmit={handleJoin} className="flex w-full max-w-xs flex-col gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
          autoFocus
          className="rounded-xl bg-white/10 px-4 py-3 text-lg text-white placeholder:text-blue-300"
        />
        <button
          type="submit"
          className="rounded-xl bg-red-600 px-4 py-3 text-lg font-semibold hover:bg-red-500"
        >
          Join
        </button>
      </form>
      {error && <p className="text-red-300">{error}</p>}
    </main>
  )
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#0b1d3a] p-6 text-center text-white">
          Connecting…
        </main>
      }
    >
      <JoinContent />
    </Suspense>
  )
}