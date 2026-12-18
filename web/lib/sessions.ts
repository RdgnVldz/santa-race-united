import type { HostSession } from './types'

const KEY = 'santa-host-sessions'

export function getSessions(): HostSession[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function getSession(code: string): HostSession | null {
  return getSessions().find((s) => s.code === code.toUpperCase()) ?? null
}

export function saveSession(session: HostSession) {
  const list = getSessions().filter((s) => s.code !== session.code)
  list.unshift(session)
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // storage full or blocked: the room just won't be listed
  }
}

export function removeSession(code: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(getSessions().filter((s) => s.code !== code)))
  } catch {
    // ignore
  }
}