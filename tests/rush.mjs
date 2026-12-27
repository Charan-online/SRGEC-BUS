import { createRequire } from 'node:module'
import { once } from 'node:events'
import { randomBytes, createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { openDatabase, createUser } from '../backend/db.js'
import { createApp } from '../backend/app.js'

const WebSocket = createRequire(new URL('../backend/package.json', import.meta.url))('ws')
const directory = mkdtempSync(join(tmpdir(), 'srgec-rush-'))
const db = openDatabase(join(directory, 'rush.sqlite'))
const app = createApp(db, true)
const server = app.listen(0, '127.0.0.1')
app.locals.live.attach(server)
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/api/'
const digest = (token) => createHash('sha256').update(token).digest('hex')
const key = () => randomBytes(32).toString('hex')
const fleet = [],
  logins = [],
  gps = []
const readings = [],
  students = []
const password = key()

async function request(path, headers, body, stats) {
  const start = performance.now()
  const response = await fetch(base + path, {
    headers: { ...headers, 'Content-Type': 'application/json' },
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  const result = response.status === 204 ? null : await response.json()
  stats.push({ status: response.status, duration: performance.now() - start })
  return result
}
function summary(name, list) {
  const sorted = list.map((r) => r.duration).sort((a, b) => a - b)
  const statuses = list.reduce((counts, item) => {
    counts[item.status] = (counts[item.status] || 0) + 1
    return counts
  }, {})
  console.log(
    name,
    statuses,
    'p95',
    Math.round(sorted[Math.ceil(list.length * 0.95) - 1]),
    'ms, max',
    Math.round(sorted.at(-1)),
    'ms',
  )
}
try {
  await createUser(db, { id: 'sample', name: 'Sample', password, role: 'student' })
  const insert = db.prepare("INSERT INTO users SELECT ?,?,password,role FROM users WHERE id='SAMPLE'")
  const grant = db.prepare('INSERT INTO sessions VALUES(?,?,?)')
  const assign = db.prepare('INSERT INTO assignments VALUES(?,?,?)')
  const started = Date.now() - 10000
  db.exec('BEGIN')
  for (let i = 0; i < 25; i++) {
    const bus = 'BUS' + i
    const token = key()
    const stops = Array.from({ length: 12 }, (_, j) => ({
      name: 'Stop ' + j,
      lat: 16 + i * 0.01,
      lng: 81 + j * 0.01,
    }))
    const route = JSON.stringify(stops)
    db.prepare('INSERT INTO buses VALUES (?,?,?,?,?,1)').run(
      bus,
      'Driver ' + i,
      40,
      route,
      digest(token),
    )
    const trip = db
      .prepare('INSERT INTO trips(bus,started,stops) VALUES(?,?,?)')
      .run(bus, started, route).lastInsertRowid
    readings.push({ token, trip, lat: stops[0].lat })
    for (let j = 0; j < 40; j++) {
      const id = 'S' + students.length
      const session = key()
      insert.run(id, id)
      grant.run(digest(session), id, Date.now() + 3600000)
      assign.run(id, bus, 'Stop 5')
      students.push({ id, bus, cookie: 'sid=' + session })
    }
    for (let j = 0; j < 20; j++)
      db.prepare('INSERT INTO notices(bus,message,at) VALUES(?,?,?)').run(
        bus,
        'Announcement ' + j,
        started,
      )
  }
  db.exec('COMMIT')
  // Four live subscribers per route, alongside the HTTP load.
  const streams = await Promise.all(
    students
      .filter((_, i) => i % 10 === 0)
      .map(async ({ cookie }) => {
        const socket = new WebSocket(base.replace('http', 'ws') + 'live', {
          origin: new URL(base).origin,
          headers: { cookie },
          handshakeTimeout: 10000,
        })
        const stream = { updates: 0 }
        socket.on('message', (data) => {
          if (data.toString() === 'fleet') stream.updates++
        })
        await once(socket, 'message')
        return stream
      }),
  )
  async function update() {
    const before = streams.map((s) => s.updates)
    await Promise.all(
      readings.map(({ token, trip, lat }) =>
        request(
          'gps/location',
          { authorization: 'Bearer ' + token },
          { trip, lat, lng: 81, at: Date.now(), speed: 25 },
          gps,
        ),
      ),
    )
    const received = () => streams.every((s, i) => s.updates > before[i])
    for (let attempt = 0; attempt < 100 && !received(); attempt++) await sleep(50)
    assert.ok(received(), 'Each subscriber must receive a new signal during this GPS wave')
  }
  await update()
  for (let wave = 0; wave < 3; wave++) {
    const start = performance.now()
    const burst =
      wave === 0
        ? students.slice(0, 20).map(({ id }) => request('auth/login', {}, { id, password }, logins))
        : []
    if (wave) burst.push(update())
    for (let worker = 0; worker < 50; worker++)
      burst.push(
        (async () => {
          for (let index = worker; index < students.length; index += 50) {
            const { id, bus, cookie } = students[index]
            const data = await request('fleet', { cookie }, null, fleet)
            assert.equal(data.viewer, id)
            assert.equal(data.buses.length, 1)
            assert.equal(data.buses[0].id, bus)
            assert.equal(data.buses[0].status, 'Live')
            assert.equal(data.notices.length, 20)
            assert.ok(data.notices.every((n) => n.bus === bus))
          }
        })(),
      )
    await Promise.all(burst)
    if (wave < 2) await sleep(Math.max(0, 5000 - (performance.now() - start)))
  }
  assert.ok(streams.every((s) => s.updates >= 3))
  console.log(streams.length, 'WebSocket subscribers received all three GPS waves')
  summary('Fleet', fleet)
  summary('Login', logins)
  summary('GPS', gps)
  assert.equal(fleet.length, 3000)
  assert.equal(gps.length, 75)
  assert.equal(logins.length, 20)
  assert.ok([...fleet, ...logins, ...gps].every((r) => [200, 204].includes(r.status)))
} finally {
  app.locals.live.close()
  server.closeAllConnections()
  server.close()
  db.close()
  rmSync(directory, { recursive: true, force: true, maxRetries: 3 })
}
