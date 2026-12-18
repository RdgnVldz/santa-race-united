import type { RaceHistoryEntry } from '@/lib/types'

const MEDALS = ['🥇', '🥈', '🥉']

export default function Winners({ history }: { history: RaceHistoryEntry[] }) {
  const ordered = [...history].sort((a, b) => a.raceNumber - b.raceNumber)
  return (
    <div className="w-full rounded-2xl border-2 border-yellow-400/60 bg-yellow-400/10 p-4 text-left">
      <h2 className="mb-3 text-center text-2xl font-extrabold text-yellow-300">
        🏆 Winners
      </h2>
      {ordered.length === 0 ? (
        <p className="text-center text-sm text-white/60">No winners yet</p>
      ) : (
        <ol className="max-h-[40vh] space-y-2 overflow-y-auto">
          {ordered.map((h, i) => (
            <li
              key={h.raceNumber}
              className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2"
            >
              <span className="w-10 text-center text-2xl font-bold">
                {MEDALS[i] ?? `#${i + 1}`}
              </span>
              <span className="flex-1 truncate text-lg font-semibold">{h.winnerName}</span>
              <span className="text-xs text-white/60">Race {h.raceNumber}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}