import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt, randomUUID } from 'node:crypto'
import type { LobbyState, Participant, ParticipantSource, Room } from './types'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I
export const MAX_PARTICIPANTS = 100
export const MAX_NAME_LENGTH = 20
export const ALLOWED_DURATIONS = [15, 30]
const ROOM_TTL_MS = 7 * 24 * 60 * 60 * 1000

const rooms = new Map<string, Room>()

const DATA_DIR = process.env.DATA_DIR || './data'
const DATA_FILE = join(DATA_DIR, 'rooms.json')
let saveTimer: ReturnType<typeof setTimeout> | null = null

export function saveNow(): void {
  try {
    mkdirSync(DATA_DIR, { recursive: true })
    const tmp = `${DATA_FILE}.tmp`
    writeFileSync(tmp, JSON.stringify(Array.from(rooms.values())))
    renameSync(tmp, DATA_FILE)
  } catch (err) {
    console.error('Could not save rooms', err)
  }
}

function scheduleSave(): void {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    saveNow()
  }, 500)
}

export function loadRooms(): void {
  try {
    if (!existsSync(DATA_FILE)) return
    const list = JSON.parse(readFileSync(DATA_FILE, 'utf8')) as Room[]
    for (const room of list) {
      for (const p of room.participants) p.connected = false // phones reconnect themselves
      rooms.set(room.code, room)
    }
    console.log(`Restored ${list.length} room(s)`)
  } catch (err) {
    console.error('Could not load rooms', err)
  }
}

export const allRooms = () => Array.from(rooms.values())

export function listRooms() {
  return allRooms()
    .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
    .map((r) => ({
      code: r.code,
      status: r.status,
      raceNumber: r.raceNumber,
      players: r.participants.length,
      lastWinner: r.history.length ? r.history[r.history.length - 1].winnerName : null,
      lastActivityAt: r.lastActivityAt,
    }))
}

function makeCode(): string {
  let code = ''
  do {
    code = Array.from(
      { length: 4 },
      () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
    ).join('')
  } while (rooms.has(code))
  return code
}

export function createRoom(): Room {
  const now = Date.now()
  const room: Room = {
    code: makeCode(),
    hostToken: randomUUID(),
    status: 'lobby',
    durationSec: 15,
    raceNumber: 1,
    participants: [],
    history: [],
    createdAt: now,
    lastActivityAt: now,
  }
  rooms.set(room.code, room)
  scheduleSave()
  return room
}

export function getRoom(code: unknown): Room | undefined {
  if (typeof code !== 'string') return undefined
  return rooms.get(code.trim().toUpperCase())
}

export function isHost(room: Room, token: unknown): boolean {
  return typeof token === 'string' && token === room.hostToken
}

export function touch(room: Room): void {
  room.lastActivityAt = Date.now()
  scheduleSave()
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
  return name.length > 0 ? name : null
}

function uniqueName(room: Room, base: string): string {
  const taken = new Set(room.participants.map((p) => p.name.toLowerCase()))
  if (!taken.has(base.toLowerCase())) return base
  let n = 2
  while (taken.has(`${base} ${n}`.toLowerCase())) n++
  return `${base} ${n}`
}

export type AddResult =
  | { ok: true; participant: Participant }
  | { ok: false; error: string }

export function addParticipant(
  room: Room,
  rawName: unknown,
  source: ParticipantSource
): AddResult {
  if (room.participants.length >= MAX_PARTICIPANTS) {
    return { ok: false, error: 'This room is full.' }
  }
  const base = cleanName(rawName)
  if (!base) return { ok: false, error: 'Please enter a name.' }

  const participant: Participant = {
    id: randomUUID(),
    name: uniqueName(room, base),
    source,
    token: randomUUID(),
    connected: source === 'self',
  }
  room.participants.push(participant)
  touch(room)
  return { ok: true, participant }
}

export function removeParticipant(
  room: Room,
  participantId: unknown
): Participant | undefined {
  const index = room.participants.findIndex((p) => p.id === participantId)
  if (index === -1) return undefined
  const [removed] = room.participants.splice(index, 1)
  touch(room)
  return removed
}

export function findByToken(room: Room, token: unknown): Participant | undefined {
  if (typeof token !== 'string') return undefined
  return room.participants.find((p) => p.token === token)
}

export function toLobbyState(room: Room): LobbyState {
  return {
    code: room.code,
    status: room.status,
    durationSec: room.durationSec,
    raceNumber: room.raceNumber,
    participants: room.participants.map(({ id, name, source, connected }) => ({
      id,
      name,
      source,
      connected,
    })),
    history: room.history,
  }
}

export function startCleanup(): void {
  setInterval(() => {
    const now = Date.now()
    for (const [code, room] of rooms) {
      if (now - room.lastActivityAt > ROOM_TTL_MS) rooms.delete(code) 
      startCleanup()
    }
  }, 10 * 60 * 1000)
}