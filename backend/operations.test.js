const test = require('node:test')
const assert = require('node:assert/strict')
const { openDatabase, createUser } = require('./db')
const { createApp } = require('./app')
const { Secret, TOTP } = require('otpauth')
const { once } = require('node:events')
const { forecast } = require('./eta')

test('office MFA rejects missing and reused codes and reports measured arrivals', async (t) => {
  const db = openDatabase(':memory:')
  const app = createApp(db, false)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    db.close()
  })
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api/'
  const admin = { id: 'ADMIN', password: 'temporary test phrase' }
  await createUser(db, { ...admin, role: 'admin', name: 'Office' })
  const secret = new Secret({ size: 20 })
  db.prepare('INSERT INTO admin_mfa VALUES(?,?,-1)').run(admin.id, secret.base32)
  const login = (code) =>
    fetch(base + 'auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...admin, code }),
    })
  assert.equal((await login()).status, 401)
  const code = new TOTP({ secret }).generate()
  const signed = await login(code)
  assert.equal(signed.status, 200)
  assert.equal((await login(code)).status, 401)
  const at = Date.now() - 600000
  const stops = [{ name: 'School', lat: 16.01, lng: 81 }]
  db.prepare("INSERT INTO buses VALUES('B','Driver',30,?,NULL,1)").run(JSON.stringify(stops))
  db.prepare("INSERT INTO trips(bus,started,stops) VALUES('B',?,?)").run(at, JSON.stringify(stops))
  db.prepare('INSERT INTO fixes VALUES(1,?,?,?,?)').run(at, 16, 81, 30)
  forecast(db, 1, 'B', at, { lat: 16, lng: 81 }, stops, -1)
  forecast(db, 1, 'B', at + 10000, { lat: 16.006, lng: 81 }, stops, -1)
  const prediction = db.prepare('SELECT * FROM forecasts').get()
  assert.equal(prediction.created, at)
  const report = async () =>
    (
      await fetch(base + 'admin/operations', {
        headers: { cookie: signed.headers.get('set-cookie').split(';')[0] },
      })
    ).json()
  assert.deepEqual((await report()).errors, [])
  stops[0].observedAt = prediction.predicted + 60000
  db.prepare('UPDATE trips SET stops=?').run(JSON.stringify(stops))
  const result = await report()
  assert.equal(result.mfa, true)
  assert.deepEqual(result.errors, [{ bus: 'B', samples: 1, minutes: 1, close: 1 }])
})

test('pending jobs survive reopen, retry transient failures and cascade on logout', async (t) => {
  const fs = require('node:fs')
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'srg-delivery-'))
  const file = dir + '/test.sqlite'
  let db = openDatabase(file)
  t.after(() => {
    if (db.isOpen) db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  createApp(db, false)
  db.exec(`INSERT INTO users VALUES('S','Name','unused','student');
 INSERT INTO sessions VALUES('sid','S',9999999999999);
 INSERT INTO subscribers VALUES('sid','test','{}',5);
 INSERT INTO delivery(sid,message,expires,due) VALUES('sid','{}',9999999999999,0)`)
  db.close()
  db = openDatabase(file)
  let sends = 0
  const worker = require('./outbox')(
    db,
    async () => {
      if (++sends === 1) throw Error('temporary')
    },
    {},
  )
  worker.drain()
  await new Promise(setImmediate)
  assert.equal(worker.stats.retried, 1)
  db.exec('UPDATE delivery SET due=0')
  worker.drain()
  await new Promise(setImmediate)
  assert.equal(worker.stats.delivered, 1)
  assert.equal(db.prepare('SELECT count(*) AS n FROM delivery').get().n, 0)
  // A passenger count can change between a failed send and its retry.
  db.exec(`INSERT INTO buses VALUES('B','Driver',30,'[{"name":"A"}]',NULL,1);
    INSERT INTO assignments VALUES('S','B','A');
    INSERT INTO trips(bus,started,stops) SELECT id,0,stops FROM buses;
    INSERT INTO reminders VALUES('sid',1);
    INSERT INTO delivery(sid,bus,trip,stop,message,expires,due)
      VALUES('sid','B',1,'A','{}',9999999999999,0)`)
  db.prepare('INSERT INTO loads VALUES(1,30,?)').run(Date.now())
  worker.drain()
  await new Promise(setImmediate)
  assert.equal(worker.stats.discarded, 1)
  assert.equal(worker.stats.delivered, 1)
  assert.equal(db.prepare('SELECT count(*) AS n FROM reminders').get().n, 0)
  db.exec(
    "INSERT INTO delivery(sid,message,expires,due) VALUES('sid','{}',9999999999999,0); DELETE FROM sessions",
  )
  assert.equal(db.prepare('SELECT count(*) AS n FROM delivery').get().n, 0)
})
