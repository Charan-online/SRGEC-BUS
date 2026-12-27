import test from 'node:test'
import assert from 'node:assert/strict'
import { watchFleet } from '../frontend/live.mjs'
import { expireLocations } from '../frontend/student-app/src/context/freshness.js'

test('sync on reconnect, coalesced GPS refresh, fallback polling and cleanup', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 10000 })
  const sockets = []
  class Socket {
    constructor(url) {
      this.url = url
      sockets.push(this)
    }
    close() {
      this.onclose()
    }
    send(data) {
      this.onmessage({ data })
    }
  }
  globalThis.window = { WebSocket: Socket, location: { href: 'https://example.test/dashboard' } }
  t.after(() => {
    delete globalThis.window
  })
  const control = new AbortController()
  const calls = []
  async function tick(ms) {
    t.mock.timers.tick(ms)
    await Promise.resolve()
  }
  watchFleet(async (kind) => {
    calls.push(kind)
    return true
  }, control.signal)
  await tick(0)
  assert.equal(sockets[0].url.href, 'wss://example.test/api/live')
  sockets[0].send('sync')
  await tick(750)
  sockets[0].send('fleet')
  sockets[0].send('fleet')
  await tick(750)
  assert.deepEqual(calls, ['sync', 'sync', 'fleet'])
  await tick(5000)
  assert.equal(calls.length, 3)
  sockets[0].close()
  await tick(0)
  await tick(5000)
  assert.equal(calls.length, 5)
  assert.equal(sockets.length, 2)
  sockets[1].send('sync')
  await tick(750)
  assert.equal(calls.length, 6)
  control.abort()
  await tick(60000)
  assert.equal(calls.length, 6)
})

test('seat reports expire even without a new GPS signal', () => {
  const data = { now: 300000, buses: [{ countedAt: 1000, passengers: 10, capacity: 10 }] }
  assert.equal(expireLocations(data, 0).next, 1000)
  const { next, snapshot } = expireLocations(data, 1000)
  assert.equal(next, Infinity)
  assert.equal(snapshot.now, 301000)
})
