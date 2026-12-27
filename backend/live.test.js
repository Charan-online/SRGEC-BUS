const test = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { randomBytes, createHash } = require('node:crypto')
const WebSocket = require('ws')
const { openDatabase } = require('./db')
const { createApp } = require('./app')

test(
  'live stream enforces session, origin, route membership and logout',
  { timeout: 10000 },
  async (t) => {
    const db = openDatabase(':memory:')
    const app = createApp(db, false)
    const server = app.listen(0, '127.0.0.1')
    app.locals.live.attach(server)
    t.after(() => {
      app.locals.live.close()
      server.close()
      db.close()
    })
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + server.address().port
    function session(id, role = 'student') {
      const token = randomBytes(32).toString('hex')
      db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id, id, 'unused', role)
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
        createHash('sha256').update(token).digest('hex'),
        id,
        Date.now() + 60000,
      )
      return 'sid=' + token
    }
    const cookie = session('A')
    const other = session('B')
    const office = session('OFFICE', 'admin')
    db.prepare('INSERT INTO buses VALUES(?,?,?,?,NULL,1)').run(
      'BUS',
      'Driver',
      30,
      JSON.stringify([{ name: 'Library' }]),
    )
    db.exec("INSERT INTO assignments VALUES('A','BUS','Library')")
    function open(cookie, site = origin) {
      return new WebSocket(origin.replace('http', 'ws') + '/api/live', {
        headers: { cookie },
        origin: site,
      })
    }
    await assert.rejects(once(open(''), 'open'))
    await assert.rejects(once(open(cookie, 'https://other.invalid'), 'open'))
    async function connect(cookie) {
      const socket = open(cookie)
      const messages = []
      socket.on('message', (data) => messages.push(data.toString()))
      await once(socket, 'message')
      assert.deepEqual(messages, ['sync'])
      return { socket, messages }
    }
    const a = await connect(cookie)
    const b = await connect(other)
    const admin = await connect(office)
    const send = () => app.locals.live.changed('BUS')
    send()
    send()
    await Promise.all([once(admin.socket, 'message'), once(a.socket, 'message')])
    assert.deepEqual(a.messages, ['sync', 'fleet'])
    assert.deepEqual(b.messages, ['sync'])
    db.exec("DELETE FROM assignments; INSERT INTO assignments VALUES('B','BUS','Library')")
    send()
    await once(b.socket, 'message')
    assert.deepEqual(a.messages, ['sync', 'fleet'])
    const closed = once(b.socket, 'close')
    db.exec("INSERT INTO suspended VALUES('B',0)")
    send()
    assert.equal((await closed)[0], 4001)
    const logout = once(a.socket, 'close')
    await fetch(origin + '/api/auth/logout', {
      method: 'POST',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: '{}',
    })
    assert.equal((await logout)[0], 4001)
  },
)
