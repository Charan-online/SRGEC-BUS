import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

test('push clicks carry the bus and trip through the service worker', async () => {
  const handlers = {}
  let notification, opened
  runInNewContext(
    readFileSync(new URL('../frontend/student-app/public/sw.js', import.meta.url), 'utf8'),
    {
      URLSearchParams,
      self: {
        addEventListener: (name, fn) => {
          handlers[name] = fn
        },
        registration: {
          showNotification: async (_, options) => {
            notification = options
          },
        },
      },
      clients: {
        openWindow: async (path) => {
          opened = path
        },
      },
    },
  )
  for (const [payload, path] of [
    [{ path: '/tracking', bus: 'B12', trip: 123 }, '/tracking?bus=B12&trip=123'],
    [{ path: '/notifications' }, '/notifications'],
    [{ path: '/tracking' }, '/tracking?alert=expired'],
  ]) {
    let pending
    const waitUntil = (p) => {
      pending = p
    }
    handlers.push({ data: { json: () => ({ ...payload, until: Date.now() + 60000 }) }, waitUntil })
    await pending
    handlers.notificationclick({ notification: { ...notification, close() {} }, waitUntil })
    await pending
    assert.equal(opened, path)
  }
})
