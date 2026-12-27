import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { openDatabase, createUser } from '../backend/db.js'

async function launch(file) {
  const child = spawn(process.execPath, ['backend/server.js'], {
    env: { ...process.env, DB_PATH: file, NODE_ENV: 'production', PORT: '0', HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const closed = once(child, 'close')
  for await (const line of createInterface({ input: child.stdout })) {
    const port = line.match(/Listening on port (\d+)/)?.[1]
    if (port)
      return {
        origin: 'http://127.0.0.1:' + port,
        async stop(signal) {
          child.kill(signal)
          await closed
        },
      }
  }
  throw Error('Server exited before accepting requests')
}

test(
  'an abrupt restart preserves the active trip, GPS state and account permissions',
  { timeout: 45000 },
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'srgec-restart-'))
    const file = join(dir, 'data.sqlite')
    let server
    const password = randomBytes(24).toString('hex')
    async function api(path, headers = {}, data, status = 200) {
      const response = await fetch(server.origin + '/api/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(10000),
      })
      assert.equal(response.status, status, path)
      if (path === 'auth/login') return { cookie: response.headers.get('set-cookie').split(';')[0] }
      return status === 204 ? null : response.json()
    }
    try {
      const db = openDatabase(file)
      try {
        for (const role of ['admin', 'student'])
          await createUser(db, { id: role, name: role, password, role })
      } finally {
        db.close()
      }
      server = await launch(file)
      const admin = await api('auth/login', {}, { id: 'admin', password })
      const student = await api('auth/login', {}, { id: 'student', password })
      const stops = [
        { name: 'Start', lat: 16, lng: 81 },
        { name: 'End', lat: 16.05, lng: 81 },
      ]
      await api('admin/buses', admin, { id: 'B', driver: 'Driver', stops, capacity: 20 }, 204)
      await api('admin/assign', admin, { student: 'student', bus: 'B', stop: 'End' }, 204)
      const { token } = await api('admin/device', admin, { id: 'B' })
      const gps = { authorization: 'Bearer ' + token }
      const { trip, started } = await api('gps/start', gps, {}, 201)
      await api('gps/location', gps, { trip, at: started, lat: 16, lng: 81, speed: null }, 204)
      await api('gps/location', gps, { trip, at: started + 1000, lat: 16, lng: 81, speed: null }, 204)
      await server.stop('SIGKILL')
      server = await launch(file)
      assert.deepEqual(await api('gps/start', gps, {}), { trip, started })
      const [bus] = (await api('fleet', student)).buses
      assert.equal(bus.stop, 'End')
      assert.equal(bus.stops[0].observedAt, started)
      assert.equal(bus.location.speed, null)
      assert.equal(bus.stops[1].etaMinutes, null)
      await api('admin/records', student, undefined, 403)
      assert.deepEqual(await api('admin/device', admin, { id: 'B', revoke: true }), { token: null })
      await api('auth/logout', student, {}, 204)
      await server.stop('SIGTERM')
      server = await launch(file)
      await api('fleet', student, undefined, 401)
      await api('gps/start', gps, {}, 401)
      assert.equal((await api('fleet', admin)).buses[0].status, 'Idle')
    } finally {
      await server?.stop('SIGTERM')
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
    }
  },
)
