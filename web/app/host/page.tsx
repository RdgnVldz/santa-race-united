'use client'

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import RaceView from '@/components/RaceView'
import { getSocket } from '@/lib/socket'
import type {
  Ack,
  HostSession,
  LobbyState,
  RacePlan,
  RacePlanMessage,
} from '@/lib/types'
import { startMusic, stopMusic, unlockAudio } from '@/lib/music'
import Winners from '@/components/Winners'
import { getSession, removeSession, saveSession } from '@/lib/sessions'

const DURATIONS = [15, 30]

export default function HostPage() {
  const [session, setSession] = useState<HostSession | null>(null)
  const [lobby, setLobby] = useState<LobbyState | null>(null)
  const [race, setRace] = useState<{ plan: RacePlan; startLocal: number } | null>(null)
  const [newName, setNewName] = useState('')
  const [message, setMessage] = useState('')
  const creating = useRef(false)
  const hasRace = useRef(false)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    const socket = getSocket()

    function createRoom() {
      if (creating.current) return
      creating.current = true
      socket.emit(
        'room:create',
        (res: Ack<{ code: string; hostToken: string; state: LobbyState }>) => {
          creating.current = false
          if (!res.ok) return
          const saved = { code: res.code, hostToken: res.hostToken }
          saveSession(saved)
          window.history.replaceState(null, '', `/host?room=${res.code}`)
          setSession(saved)
          setLobby(res.state)
        }
      )
    }

    // Runs on every (re)connect: the server forgets a socket's rooms when it drops.
    function init() {
      const roomCode = new URLSearchParams(window.location.search).get('room')
      if (!roomCode) {
        createRoom()
        return
      }
      const saved = getSession(roomCode)
      if (!saved) {
        setNotFound(true)
        return
      }
      socket.emit('room:hostJoin', saved, (res: Ack<{ state: LobbyState }>) => {
        if (res.ok) {
          setSession(saved)
          setLobby(res.state)
          // Reopening a room that was racing or finished: replay the SAME race.
          if (res.state.status !== 'lobby' && !hasRace.current) {
            socket.emit('race:replay', saved, () => {})
          }
        } else {
          removeSession(saved.code)
          setNotFound(true)
        }
      })
    }

    const onLobby = (state: LobbyState) => {
      setLobby(state)
      if (state.status !== 'racing') stopMusic()
      if (state.status === 'lobby') {
        hasRace.current = false
        setRace(null)
      }
    }

    const onPlan = (msg: RacePlanMessage) => {
      // Convert the server start time into this browser's clock.
      const clockOffset = msg.serverNow - Date.now()
      hasRace.current = true
      startMusic()
      setRace({ plan: msg.plan, startLocal: msg.startAt - clockOffset })
    }

    socket.on('connect', init)
    socket.on('lobby:update', onLobby)
    socket.on('race:plan', onPlan)
    if (socket.connected) init()

    return () => {
      socket.off('connect', init)
      socket.off('lobby:update', onLobby)
      socket.off('race:plan', onPlan)
    }

    stopMusic()
  }, [])

  function send(event: string, payload: object, onOk?: () => void) {
    if (!session) return
    getSocket().emit(event, { ...session, ...payload }, (res: Ack) => {
      if (res.ok) {
        setMessage('')
        onOk?.()
      } else {
        setMessage(res.error)
      }
    })
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    send('participant:add', { name }, () => setNewName(''))
  }

  if (notFound) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0b1d3a] p-8 text-center text-2xl text-white">
        <p>This room isn’t available on this device, or it has expired.</p>
        <a href="/" className="rounded-xl bg-red-600 px-6 py-3 text-lg font-semibold">
          Back to rooms
        </a>
      </main>
    )
  }

  if (!session || !lobby) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b1d3a] text-2xl text-white">
        Setting up your race…
      </main>
    )
  }

  if (race) {
    return (
      <RaceView
        plan={race.plan}
        startLocal={race.startLocal}
        participants={lobby.participants}
        canStartNew={lobby.status === 'finished'}
        onNewRace={() => send('race:new', {})}
      />
    )
  }

  const joinUrl = `${window.location.origin}/join/${lobby.code}`
  const count = lobby.participants.length

  return (
    <main className="min-h-screen bg-[#0b1d3a] p-8 text-white">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold">🎅 UA - Santa Race</h1>
        <span className="rounded-full bg-white/10 px-4 py-2 text-lg">
          Race #{lobby.raceNumber}
        </span>
      </header>

      <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
        <section className="flex flex-col items-center gap-4 rounded-2xl bg-white/5 p-6">
          <p className="text-lg text-blue-200">Scan to join</p>
          <div className="rounded-xl bg-white p-4">
            <QRCodeSVG value={joinUrl} size={280} />
          </div>
          <p className="text-sm text-blue-200">or enter the code</p>
          <p className="text-6xl font-bold tracking-widest">{lobby.code}</p>
          <p className="break-all text-center text-xs text-blue-300">{joinUrl}</p>
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-lg text-blue-200">Race length</span>
            {DURATIONS.map((sec) => (
              <button
                key={sec}
                onClick={() => send('race:setDuration', { durationSec: sec })}
                className={`rounded-xl px-5 py-3 text-lg font-semibold ${
                  lobby.durationSec === sec
                    ? 'bg-red-600'
                    : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {sec}s
              </button>
            ))}
            <button
              onClick={() => {
                unlockAudio()
                send('race:start', {})
              }}
              disabled={count < 2}
              title={count < 2 ? 'Add at least 2 players' : 'Start the race'}
              className="ml-auto rounded-xl bg-green-600 px-8 py-3 text-lg font-bold hover:bg-green-500 disabled:opacity-40"
            >
              Start race
            </button>
          </div>

          <form onSubmit={handleAdd} className="flex gap-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Add a name manually"
              maxLength={20}
              className="flex-1 rounded-xl bg-white/10 px-4 py-3 text-lg text-white placeholder:text-blue-300"
            />
            <button
              type="submit"
              className="rounded-xl bg-white/20 px-6 py-3 text-lg font-semibold hover:bg-white/30"
            >
              Add
            </button>
          </form>
          {message && <p className="text-red-300">{message}</p>}
          
          {count < 2 && (
            <p className="text-yellow-300">
              Need at least 2 players to race. Add names above or scan the QR to join.
            </p>
          )}

          <div>
            <h2 className="mb-3 text-2xl font-semibold">
              {count} {count === 1 ? 'player' : 'players'} ready
            </h2>
            <ul className="grid max-h-[45vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 xl:grid-cols-4">
              {lobby.participants.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-white/10 px-3 py-2"
                >
                  <span className="flex items-center gap-2 truncate">
                    {p.source === 'self' && (
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          p.connected ? 'bg-green-400' : 'bg-gray-500'
                        }`}
                      />
                    )}
                    <span className="truncate">{p.name}</span>
                  </span>
                  <button
                    onClick={() => send('participant:remove', { participantId: p.id })}
                    aria-label={`Remove ${p.name}`}
                    className="ml-2 text-xl text-red-300 hover:text-red-100"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <Winners history={lobby.history} />
        </section>
      </div>
    </main>
  )
}