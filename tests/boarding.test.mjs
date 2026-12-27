import test from 'node:test'
import assert from 'node:assert/strict'
import { ranked, boarding, seats } from '../frontend/student-app/src/context/boarding.js'
test('prioritize earliest pickup and exclude unavailable buses', () => {
  const bus = {
    status: 'Live',
    stop: 'A',
    reached: -1,
    capacity: 20,
    stops: [{ name: 'A', etaMinutes: 3 }, {}],
  }
  const full = { ...bus, countedAt: 1000, passengers: 20 }
  const later = { ...bus, stops: [{ name: 'A', etaMinutes: 12 }, {}] }
  for (const excluded of [
    full,
    { ...bus, direction: 'return' },
    { ...bus, reached: 0 },
    ...['Idle', 'Offline', 'Cancelled'].map((status) => ({ ...bus, status })),
  ])
    assert.deepEqual(ranked([later, excluded, bus], 2000), [bus, later])
  assert.equal(seats(full, 301000), null)
  assert.equal(boarding(full, 2000), 'Full')
})
