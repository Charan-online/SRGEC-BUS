const test = require('node:test')
const assert = require('node:assert/strict')
const { openDatabase, createUser } = require('./db')
const { createApp } = require('./app')
test('session lifecycle and access controls', async (t) => {
  const db = openDatabase(':memory:')
  const server = createApp(db, true).listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    db.close()
  })
  const credentials = { id: 'abc', password: 'testing only 12345' }
  await createUser(db, { ...credentials, name: 'Test', role: 'student' })
  const request = (route, body, cookie = '', extra = {}) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/auth/' + route, {
      method: body ? 'POST' : 'GET',
      body: JSON.stringify(body),
      headers: { cookie, 'Content-Type': 'application/json', ...extra },
    })
  assert.equal(await (await request('session')).json(), null)
  assert.equal((await request('me')).status, 401)
  assert.equal((await request('login', credentials, '', { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await request('login', { id: [], password: 'x' })).status, 400)
  assert.equal((await request('login', { ...credentials, password: 'wrong' })).status, 401)
  const login = await request('login', credentials)
  const header = login.headers.get('set-cookie')
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(header.includes(flag))
  const cookie = header.split(';')[0]
  assert.deepEqual(await (await request('session', undefined, cookie)).json(), {
    id: 'ABC',
    name: 'Test',
    role: 'student',
  })
  assert.deepEqual(await (await request('me', undefined, cookie)).json(), {
    id: 'ABC',
    name: 'Test',
    role: 'student',
  })
  assert.equal((await request('logout', {}, cookie)).status, 204)
  assert.equal((await request('me', undefined, cookie)).status, 401)
  const second = (await request('login', credentials)).headers.get('set-cookie').split(';')[0]
  const third = (await request('login', credentials)).headers.get('set-cookie').split(';')[0]
  const change = { current: credentials.password, password: 'another unique test value' }
  assert.equal((await request('password', change)).status, 401)
  assert.equal((await request('password', { ...change, current: 'incorrect' }, second)).status, 400)
  assert.equal((await request('password', { ...change, password: change.current }, second)).status, 400)
  assert.equal((await request('password', change, second)).status, 204)
  for (const sid of [second, third]) assert.equal((await request('me', undefined, sid)).status, 401)
  assert.equal((await request('login', credentials)).status, 401)
  const next = await request('login', { ...credentials, password: change.password })
  assert.equal(next.status, 200)
  const fresh = next.headers.get('set-cookie').split(';')[0]
  db.exec('UPDATE sessions SET expires=0')
  assert.equal((await request('me', undefined, fresh)).status, 401)
})
