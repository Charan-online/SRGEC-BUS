const test = require('node:test')
const assert = require('node:assert/strict')
const { position, transmitter, receiver } = require('../gps-tracker/background.cjs')
const net = require('node:net')
const raw = {
  class: 'TPV',
  time: new Date().toISOString(),
  mode: 3,
  lat: 16,
  lon: 81,
  speed: 10,
  eph: 8,
}
test('receiver decodes gpsd stream and rejects uncertain readings', async (t) => {
  assert.equal(position({ ...raw, eph: 100 }), undefined)
  assert.equal(position({ ...raw, mode: 1 }), undefined)
  const server = net.createServer((socket) =>
    socket.once('data', () => socket.write(JSON.stringify(raw) + '\n')),
  )
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const fix = await new Promise((resolve) => {
    const close = receiver((p) => {
      close()
      resolve(p)
    }, server.address().port)
  })
  assert.deepEqual(fix, { at: Date.parse(raw.time), lat: 16, lng: 81, speed: 36 })
})
test('during outage retain only newest fresh position and retry once connected', async () => {
  let offline = true
  const sent = []
  const tx = transmitter({ started: 0, trip: 12 }, async (action, p) => {
    if (offline) throw Error('offline')
    sent.push(p)
  })
  const now = Date.now()
  tx.accept({ at: now - 16000 })
  assert.equal(await tx.flush(), false)
  tx.accept({ at: now - 5000 })
  await assert.rejects(tx.flush())
  tx.accept({ at: now })
  await assert.rejects(tx.flush())
  offline = false
  await tx.flush()
  await tx.flush()
  assert.deepEqual(sent, [{ at: now, trip: 12 }])
})

test('background service verifies vehicle, starts, uploads and closes on shutdown', async () => {
  const { main } = require('../gps-tracker/background.cjs')
  const stop = new AbortController()
  const env = { BUS_URL: 'https://example.invalid', BUS_TOKEN: 'a'.repeat(64), BUS_ID: 'B1' }
  const calls = []
  await main({
    env,
    stop,
    interval: 1,
    listen: (accept) => {
      accept(position({ ...raw, time: new Date().toISOString() }))
      return () => calls.push('disconnect')
    },
    request: async (url, options) => {
      const action = url.split('/').pop()
      calls.push(action)
      assert.equal(options.headers.Authorization, 'Bearer ' + env.BUS_TOKEN)
      if (action === 'identify') return Response.json({ bus: 'B1' })
      if (action === 'start') return Response.json({ trip: 17, started: Date.now() - 100 })
      assert.equal(JSON.parse(options.body).trip, 17)
      if (action === 'location') stop.abort()
      return new Response(null, { status: 204 })
    },
  })
  assert.deepEqual(calls, ['identify', 'start', 'location', 'disconnect', 'end'])
})
