export type RoomStatus = 'lobby' | 'racing' | 'finished'
export type ParticipantSource = 'self' | 'host'

// Server-only. The token is a secret and must never be sent to other clients.
export interface Participant {
  id: string
  name: string
  source: ParticipantSource
  token: string
  connected: boolean
}

// Safe to broadcast.
export interface PublicParticipant {
  id: string
  name: string
  source: ParticipantSource
  connected: boolean
}

// Everything the host screen needs to animate one race.
export interface RacePlan {
  raceId: string
  raceNumber: number
  durationSec: number
  winnerId: string
  keyframeInterval: number
  paths: Record<string, number[]>
}

export interface RaceRecord {
  plan: RacePlan
  startAt: number // server clock, ms
  recorded: boolean // true once the result is in the history
}

export interface RaceHistoryEntry {
  raceNumber: number
  winnerName: string
  finishedAt: number
}

export interface Room {
  code: string
  hostToken: string
  status: RoomStatus
  durationSec: number
  raceNumber: number
  participants: Participant[]
  race?: RaceRecord
  history: RaceHistoryEntry[]
  createdAt: number
  lastActivityAt: number
}

export interface LobbyState {
  code: string
  status: RoomStatus
  durationSec: number
  raceNumber: number
  participants: PublicParticipant[]
  history: RaceHistoryEntry[]
}