import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KEYFRAME_INTERVAL, generateRace } from './race'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)

test('the winner ends exactly at 1 and everyone else ends clearly short', () => {
  for (const n of [2, 3, 10, 60]) {
    const plan = generateRace(ids(n), 30, 1)
    for (const id of ids(n)) {
      const path = plan.paths[id]
      const last = path[path.length - 1]
      if (id === plan.winnerId) assert.equal(last, 1)
      else assert.ok(last <= 0.97, `${id} ended at ${last}, too close to the line`)
    }
  }
})

test('nobody runs backwards and everyone starts at 0', () => {
  for (const duration of [15, 30]) {
    const plan = generateRace(ids(60), duration, 1)
    for (const path of Object.values(plan.paths)) {
      assert.equal(path[0], 0)
      for (let i = 1; i < path.length; i++) {
        assert.ok(path[i] >= path[i - 1], 'a runner moved backwards')
      }
    }
  }
})

test('nobody crosses the finish line before the end', () => {
  const plan = generateRace(ids(60), 60, 1)
  for (const path of Object.values(plan.paths)) {
    for (let i = 0; i < path.length - 1; i++) {
      assert.ok(path[i] < 1, 'someone reached the line early')
    }
  }
})

test('every path has one sample per keyframe', () => {
  for (const duration of [15, 30]) {
    const plan = generateRace(ids(5), duration, 1)
    const expected = Math.ceil(duration / KEYFRAME_INTERVAL) + 1
    for (const path of Object.values(plan.paths)) assert.equal(path.length, expected)
  }
})

test('a forced winner index and seed reproduce the same race', () => {
  const a = generateRace(ids(8), 30, 1, { winnerIndex: 3, seed: 42 })
  const b = generateRace(ids(8), 30, 1, { winnerIndex: 3, seed: 42 })
  assert.equal(a.winnerId, 'p3')
  assert.deepEqual(a.paths, b.paths)
})

test('the winner is spread evenly across participants', () => {
  const counts: Record<string, number> = {}
  const runs = 3000
  for (let i = 0; i < runs; i++) {
    const plan = generateRace(ids(5), 30, 1)
    counts[plan.winnerId] = (counts[plan.winnerId] ?? 0) + 1
  }
  for (const id of ids(5)) {
    const share = (counts[id] ?? 0) / runs
    assert.ok(share > 0.15 && share < 0.25, `${id} won ${(share * 100).toFixed(1)}%`)
  }
})

test('races have lead changes, so they are not a boring wire-to-wire run', () => {
  let racesWithChange = 0
  const runs = 200
  for (let r = 0; r < runs; r++) {
    const plan = generateRace(ids(8), 60, 1)
    const steps = plan.paths.p0.length
    let leader = ''
    let changes = 0
    for (let i = 1; i < steps; i++) {
      let best = ''
      let bestValue = -1
      for (const id of ids(8)) {
        if (plan.paths[id][i] > bestValue) {
          bestValue = plan.paths[id][i]
          best = id
        }
      }
      if (leader && best !== leader) changes++
      leader = best
    }
    if (changes >= 1) racesWithChange++
  }
  assert.ok(racesWithChange / runs > 0.8, `only ${racesWithChange}/${runs} races had a lead change`)
})

test('fewer than 2 participants is rejected', () => {
  assert.throws(() => generateRace(['only'], 30, 1))
})