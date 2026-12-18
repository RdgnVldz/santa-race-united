export type RoomStatus = 'lobby' | 'racing' | 'finished'
export type ParticipantSource = 'self' | 'host'

export interface PublicParticipant {
  id: string
  name: string
  source: ParticipantSource
  connected: boolean
}

export interface RaceHistoryEntry {
  raceNumber: number
  winnerName: string
  finishedAt: number
}

export interface RacePlan {
  raceId: string
  raceNumber: number
  durationSec: number
  winnerId: string
  keyframeInterval: number
  paths: Record<string, number[]>
}

// What the server sends the host screen when a race starts or replays.
export interface RacePlanMessage {
  plan: RacePlan
  startAt: number // server clock, ms
  serverNow: number // server clock when it was sent, ms
}

export interface LobbyState {
  code: string
  status: RoomStatus
  durationSec: number
  raceNumber: number
  participants: PublicParticipant[]
  history: RaceHistoryEntry[]
}

export interface HostSession {
  code: string
  hostToken: string
}

// Shape of every server acknowledgement
export type Ack<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string }

export interface RoomSummary {
  code: string
  status: RoomStatus
  raceNumber: number
  players: number
  lastWinner: string | null
  lastActivityAt: number
}