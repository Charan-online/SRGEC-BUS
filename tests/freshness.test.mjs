import test from 'node:test'
import assert from 'node:assert/strict'
import { expireLocations } from '../frontend/student-app/src/context/freshness.js'

test('expiry removes only stale coordinates and estimates, retaining the route and alerts', () => {
  const bus = {
    status: 'Live',
    location: { lat: 16, lng: 81 },
    stops: [{ name: 'A', lat: 16, lng: 81, etaMinutes: 2, distanceKm: 1 }],
  }
  const data = {
    buses: [{ ...bus, remainingMs: 50 }, { ...bus, remainingMs: 500 }, { status: 'Idle' }],
    notices: [{ message: 'Hi' }],
  }
  const { snapshot, next } = expireLocations(data, 50)
  assert.equal(next, 450)
  assert.equal(snapshot.buses[0].status, 'Offline')
  assert.equal(snapshot.buses[0].location, null)
  assert.deepEqual(snapshot.buses[0].stops, [{ name: 'A', lat: 16, lng: 81 }])
  assert.equal(snapshot.buses[1].status, 'Live')
  assert.equal(snapshot.buses[2].status, 'Idle')
  assert.deepEqual(snapshot.notices, data.notices)
  assert.equal(expireLocations(data, 501).next, Infinity)
})
