import { createServer } from 'node:http'
import cors from 'cors'
import express from 'express'
import { Server } from 'socket.io'
import {
  ALLOWED_DURATIONS,
  addParticipant,
  createRoom,
  findByToken,
  getRoom,
  isHost,
  removeParticipant,
  startCleanup,
  toLobbyState,
  touch,
  allRooms, listRooms, loadRooms, saveNow
} from './rooms'
import { generateRace } from './race'
import type { Room } from './types'

const PORT = Number(process.env.PORT) || 4000
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*'
const COUNTDOWN_MS = 5000

const app = express()
app.use(cors({ origin: CLIENT_ORIGIN }))
app.get('/health', (_req, res) => res.json({ ok: true }))
app.get('/rooms', (_req, res) => res.json(listRooms()))

const httpServer = createServer(app)
const io = new Server(httpServer, { cors: { origin: CLIENT_ORIGIN } })

type Ack = (payload: unknown) => void
const reply = (ack: unknown, payload: unknown) => {
  if (typeof ack === 'function') (ack as Ack)(payload)
}

function broadcast(room: Room) {
  io.to(room.code).emit('lobby:update', toLobbyState(room))
}

// Returns the room only if the code exists AND the host token is valid.
function hostRoom(code: unknown, token: unknown): Room | null {
  const room = getRoom(code)
  return room && isHost(room, token) ? room : null
}

// The plan contains the winner, so only host screens ever receive it.
function sendPlan(room: Room) {
  if (!room.race) return
  io.to(`host:${room.code}`).emit('race:plan', {
    plan: room.race.plan,
    startAt: room.race.startAt,
    serverNow: Date.now(),
  })
}

// Removes the finished race's winner so they sit out the next race.
function removeWinner(room: Room) {
  const winnerId = room.race?.plan.winnerId
  if (!winnerId) return
  const winner = removeParticipant(room, winnerId)
  if (!winner) return
  io.to(`p:${winner.id}`).emit('participant:removed', { reason: 'won' })
  io.in(`p:${winner.id}`).socketsLeave(room.code)
}

// The server decides when a race is over, not the host screen.
const finishTimers = new Map<string, ReturnType<typeof setTimeout>>()

function scheduleFinish(room: Room) {
  const race = room.race
  if (!race) return

  const existing = finishTimers.get(room.code)
  if (existing) clearTimeout(existing)

  const msLeft = race.startAt + race.plan.durationSec * 1000 - Date.now()
  const timer = setTimeout(() => {
    finishTimers.delete(room.code)
    room.status = 'finished'
    if (!race.recorded) {
      race.recorded = true
      const winner = room.participants.find((p) => p.id === race.plan.winnerId)
      room.history.push({
        raceNumber: race.plan.raceNumber,
        winnerName: winner?.name ?? 'Unknown',
        finishedAt: Date.now(),
      })
    }
    touch(room)
    broadcast(room)
  }, Math.max(0, msLeft))
  finishTimers.set(room.code, timer)
}

io.on('connection', (socket) => {
  // HOST: create a new room
  socket.on('room:create', (ack) => {
    const room = createRoom()
    socket.join(room.code)
    socket.join(`host:${room.code}`)
    reply(ack, {
      ok: true,
      code: room.code,
      hostToken: room.hostToken,
      state: toLobbyState(room),
    })
  })

  // HOST: reconnect after a refresh (token comes from localStorage)
  socket.on('room:hostJoin', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room) return reply(ack, { ok: false, error: 'Room not found.' })
    socket.join(room.code)
    socket.join(`host:${room.code}`)
    touch(room)
    reply(ack, { ok: true, state: toLobbyState(room) })
  })

  // PLAYER: join (or rejoin with a saved token)
  socket.on('room:join', (data, ack) => {
    const room = getRoom(data?.code)
    if (!room) return reply(ack, { ok: false, error: 'Room not found.' })

    // Rejoin: a valid token reattaches the same participant.
    const existing = findByToken(room, data?.token)
    if (existing) {
      existing.connected = true
      socket.data.roomCode = room.code
      socket.data.participantId = existing.id
      socket.join(room.code)
      socket.join(`p:${existing.id}`)
      touch(room)
      broadcast(room)
      return reply(ack, {
        ok: true,
        participantId: existing.id,
        token: existing.token,
        name: existing.name,
        state: toLobbyState(room),
      })
    }

    if (room.status !== 'lobby') {
      return reply(ack, { ok: false, error: 'The race already started.' })
    }

    const result = addParticipant(room, data?.name, 'self')
    if (!result.ok) return reply(ack, result)

    const p = result.participant
    socket.data.roomCode = room.code
    socket.data.participantId = p.id
    socket.join(room.code)
    socket.join(`p:${p.id}`)
    broadcast(room)
    reply(ack, {
      ok: true,
      participantId: p.id,
      token: p.token,
      name: p.name,
      state: toLobbyState(room),
    })
  })

  // HOST: add a name manually
  socket.on('participant:add', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room) return reply(ack, { ok: false, error: 'Not allowed.' })
    if (room.status !== 'lobby') {
      return reply(ack, { ok: false, error: 'The race already started.' })
    }
    const result = addParticipant(room, data?.name, 'host')
    if (!result.ok) return reply(ack, result)
    broadcast(room)
    reply(ack, { ok: true })
  })

  // HOST: remove a participant
  socket.on('participant:remove', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room) return reply(ack, { ok: false, error: 'Not allowed.' })
    if (room.status !== 'lobby') {
      return reply(ack, { ok: false, error: 'The race already started.' })
    }
    const removed = removeParticipant(room, data?.participantId)
    if (!removed) return reply(ack, { ok: false, error: 'Participant not found.' })
    io.to(`p:${removed.id}`).emit('participant:removed')
    io.in(`p:${removed.id}`).socketsLeave(room.code)
    broadcast(room)
    reply(ack, { ok: true })
  })

  // HOST: change duration
  socket.on('race:setDuration', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room) return reply(ack, { ok: false, error: 'Not allowed.' })
    if (room.status !== 'lobby') {
      return reply(ack, { ok: false, error: 'The race already started.' })
    }
    const sec = Number(data?.durationSec)
    if (!ALLOWED_DURATIONS.includes(sec)) {
      return reply(ack, { ok: false, error: 'Invalid duration.' })
    }
    room.durationSec = sec
    touch(room)
    broadcast(room)
    reply(ack, { ok: true })
  })

  // HOST: start a race. The server picks the winner and builds the plan.
  socket.on('race:start', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room) return reply(ack, { ok: false, error: 'Not allowed.' })
    if (room.status !== 'lobby') {
      return reply(ack, { ok: false, error: 'A race is already running.' })
    }
    if (room.participants.length < 2) {
      return reply(ack, { ok: false, error: 'Add at least 2 players.' })
    }

    const plan = generateRace(
      room.participants.map((p) => p.id),
      room.durationSec,
      room.raceNumber
    )
    room.race = { plan, startAt: Date.now() + COUNTDOWN_MS, recorded: false }
    room.status = 'racing'
    touch(room)
    scheduleFinish(room)
    broadcast(room)
    sendPlan(room)
    reply(ack, { ok: true })
  })

  // HOST: replay the SAME race (same winner), e.g. after a screen refresh.
  socket.on('race:replay', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room || !room.race) {
      return reply(ack, { ok: false, error: 'There is no race to replay.' })
    }
    room.race.startAt = Date.now() + COUNTDOWN_MS
    room.status = 'racing'
    touch(room)
    scheduleFinish(room)
    broadcast(room)
    sendPlan(room)
    reply(ack, { ok: true })
  })

  // HOST: back to the lobby for a brand-new race (new winner, same players).
  socket.on('race:new', (data, ack) => {
    const room = hostRoom(data?.code, data?.hostToken)
    if (!room) return reply(ack, { ok: false, error: 'Not allowed.' })
    if (room.status !== 'finished') {
      return reply(ack, { ok: false, error: 'The race is not finished yet.' })
    }
    removeWinner(room)
    room.status = 'lobby'
    room.race = undefined
    room.raceNumber += 1
    touch(room)
    broadcast(room)
    reply(ack, { ok: true })
  })

  socket.on('disconnect', () => {
    const room = getRoom(socket.data.roomCode)
    if (!room) return
    const p = room.participants.find((x) => x.id === socket.data.participantId)
    if (p) {
      p.connected = false
      broadcast(room)
    }
  })
})

loadRooms()
// A race that was running when the server stopped gets its finish timer back.
for (const room of allRooms()) {
  if (room.status === 'racing' && room.race) scheduleFinish(room)
}
const shutdown = () => {
  saveNow()
  process.exit(0)
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

startCleanup()
httpServer.listen(PORT, () => {
  console.log(`Santa Race server on port ${PORT}`)
})