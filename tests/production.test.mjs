import { checkRelease } from '../backend/check-release.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { openDatabase, createUser } from '../backend/db.js'
import { verifyBundles } from '../backend/readiness.js'
import { snapshot } from '../backend/snapshot.js'
import { devices } from '../backend/fleet.js'
import express from '../backend/node_modules/express/index.js'

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'srgec-ci-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }))
  return path.join(dir, 'test.sqlite')
}

test('snapshot from live WAL, safe restore, no overwrite or old access', async (t) => {
  const file = fixture(t)
  const db = openDatabase(file)
  try {
    devices(express(), db)
    db.exec(`
      INSERT INTO users VALUES ('ABC','Test','hash','student');
      INSERT INTO sessions VALUES ('digest','ABC',9999999999999);
      INSERT INTO buses VALUES ('B','Driver',35,'[]','credential',1);
      INSERT INTO assignments VALUES ('ABC','B','School');
      INSERT INTO trips(bus,started,stops) VALUES ('B',1,'[]');
    `)
    snapshot(file, file + '.backup')
    assert.throws(() => snapshot(file, file + '.backup'), /already exists/)
    assert.throws(() => snapshot(file + '.backup', file, true), /already exists/)
    snapshot(file + '.backup', file + '.restored', true)
    assert.equal(db.prepare('SELECT count(*) AS total FROM sessions').get().total, 1)
    const copy = openDatabase(file + '.restored')
    try {
      assert.equal(copy.prepare('SELECT stop FROM assignments').get().stop, 'School')
      assert.equal(copy.prepare('SELECT count(*) AS total FROM sessions').get().total, 0)
      assert.equal(copy.prepare('SELECT device FROM buses').get().device, null)
      assert.ok(copy.prepare('SELECT ended FROM trips').get().ended)
    } finally {
      copy.close()
    }
  } finally {
    db.close()
  }
})

test(
  'production server serves both apps, authenticates and handles concurrent fleet reads',
  { timeout: 45000 },
  async (t) => {
    const file = fixture(t)
    const db = openDatabase(file)
    const account = { id: 'test', name: 'Test', password: 'production test only', role: 'student' }
    try {
      await createUser(db, account)
      devices(express(), db)
      db.exec(`
      INSERT INTO buses VALUES ('B','Driver',35,'[{"name":"School","lat":16,"lng":81},{"name":"Office","lat":16.1,"lng":81}]',NULL,1);
      INSERT INTO assignments VALUES ('TEST','B','School');
    `)
    } finally {
      db.close()
    }
    const child = spawn(process.execPath, ['backend/server.js'], {
      env: { ...process.env, PORT: '0', HOST: '127.0.0.1', NODE_ENV: 'production', DB_PATH: file },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    const closed = once(child, 'close')
    try {
      let origin
      for await (const line of createInterface({ input: child.stdout })) {
        const match = line.match(/Listening on port (\d+)/)
        if (match) {
          origin = 'http://127.0.0.1:' + match[1]
          break
        }
      }
      assert.ok(origin, 'production startup')
      assert.ok((await checkRelease(origin)) >= 13)
      await assert.rejects(checkRelease(origin + '/admin/'), /only the origin/)
      for (const asset of ['/assets/missing.js', '/admin/assets/missing.js']) {
        assert.equal((await fetch(origin + asset)).status, 404)
      }
      for (const route of ['/', '/tracking', '/tracker/', '/admin/']) {
        const page = await fetch(origin + route)
        assert.equal(page.status, 200)
        const html = await page.text()
        assert.match(html, route === '/admin/' ? /Transport office/ : /SRGEC BUS/)
        const scripts = [...html.matchAll(/src="([^"]+\.js)"/g)]
        assert.ok(scripts.length)
        for (const [, src] of scripts) {
          const asset = await fetch(origin + src)
          assert.match(asset.headers.get('content-type'), /javascript/)
          await asset.arrayBuffer()
        }
      }
      assert.equal((await fetch(origin + '/api/health')).status, 200)
      const login = await fetch(origin + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(account),
      })
      const header = login.headers.get('set-cookie')
      assert.match(header, /Secure/)
      const headers = { cookie: header.split(';')[0] }
      const durations = []
      for (let batch = 0; batch < 5; batch++)
        await Promise.all(
          Array.from({ length: 40 }, async () => {
            const start = performance.now()
            const response = await fetch(origin + '/api/fleet', { headers })
            assert.equal(response.status, 200)
            assert.equal((await response.json()).buses[0].id, 'B')
            durations.push(performance.now() - start)
          }),
        )
      t.diagnostic(
        '200 fleet requests, concurrency 40, local p95 ' +
          Math.ceil(durations.sort((a, b) => a - b)[189]) +
          'ms',
      )
    } finally {
      child.kill()
      await closed
    }
  },
)

test('production startup rejects missing, empty and misrouted frontend bundles', (t) => {
  const root = path.dirname(fixture(t))
  for (const [app, prefix] of [
    ['student-app', '/'],
    ['admin-dashboard', '/admin/'],
  ]) {
    const dist = path.join(root, app, 'dist')
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true })
    const entry = path.join(dist, 'index.html')
    fs.writeFileSync(entry, '<script src="' + prefix + 'assets/app.js"></script>')
    const js = path.join(dist, 'assets/app.js')
    assert.throws(() => verifyBundles(root), /ENOENT/)
    fs.writeFileSync(js, '')
    assert.throws(() => verifyBundles(root), /Empty asset/)
    fs.writeFileSync(js, 'void 0')
  }
  verifyBundles(root)
  fs.writeFileSync(
    path.join(root, 'admin-dashboard', 'dist', 'index.html'),
    '<script src="/assets/app.js"></script>',
  )
  assert.throws(() => verifyBundles(root), /Unexpected asset path/)
})
