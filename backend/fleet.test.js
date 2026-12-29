const test = require('node:test')
const assert = require('node:assert/strict')
const { openDatabase, createUser } = require('./db')
const { createApp } = require('./app')

test('assignment isolation, trip lifecycle, GPS validation and revocation', async (t) => {
  const db = openDatabase(':memory:')
  const messages = []
  const webpush = require('web-push')
  const server = createApp(db, false, async (sub, payload, options) => {
    const request = webpush.generateRequestDetails(sub, payload, options)
    assert.ok(request.body.length)
    messages.push(JSON.parse(payload))
  }).listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    db.close()
  })
  const password = 'local test password'
  async function call(path, headers = {}, body, status = 200) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
    const data = status === 204 && response.status === 204 ? null : await response.json()
    assert.equal(response.status, status, path + ' ' + JSON.stringify(data))
    return status === 200 && path === 'auth/login'
      ? { cookie: response.headers.get('set-cookie').split(';')[0] }
      : data
  }
  async function account(id, role) {
    await createUser(db, { id, name: id, role, password })
    return call('auth/login', {}, { id, password })
  }
  const admin = await account('office', 'admin')
  const student = await account('s1', 'student')
  await account('s2', 'student')
  for (const endpoint of ['suspend', 'students', 'reset', 'end', 'device', 'assign', 'notices'])
    await call('admin/' + endpoint, student, {}, 403)
  await call('admin/records', student, undefined, 403)
  await call('admin/operations', student, undefined, 403)
  const accountData = { id: 's3', name: 'New student', password, role: 'admin' }
  await call('admin/students', admin, accountData, 204)
  await call('admin/students', admin, accountData, 409)
  const records = await call('admin/records', admin)
  assert.deepEqual(records.students.at(-1), { id: 'S3', name: 'New student' })
  const session = await call('auth/login', {}, accountData)
  await call('admin/records', session, undefined, 403)
  await call('admin/reset', admin, { id: 's3', password: 'different test password' }, 204)
  await call('fleet', session, undefined, 401)
  await call('auth/login', {}, accountData, 401)
  await call('admin/reset', admin, { id: 'office', password }, 404)
  const stops = [
    { name: 'A', lat: 16, lng: 81 },
    { name: 'B', lat: 16.1, lng: 81 },
  ]
  const bus = { id: 'B1', driver: 'Driver', capacity: 1, stops }
  await call('fleet', {}, undefined, 401)
  await call('admin/buses', student, bus, 403)
  await call('admin/buses', admin, {}, 400)
  await call('admin/buses', admin, { ...bus, id: ['B1'] }, 400)
  await call('admin/buses', admin, { ...bus, stops: [stops[0], stops[0]] }, 400)
  for (const id of ['B1', 'B2']) await call('admin/buses', admin, { ...bus, id }, 204)
  const fleet = () => call('fleet', student)
  assert.equal((await fleet()).buses.length, 0)
  await call('admin/assign', admin, { student: 's1', bus: 'B1', stop: 'A' }, 204)
  await call('admin/assign', admin, { student: 's2', bus: 'B1', stop: 'A' }, 204)
  await call('admin/buses', admin, { ...bus, id: 'B3', routeId: 'B1' }, 204)
  await call(
    'admin/buses',
    admin,
    { ...bus, id: 'B4', routeId: 'B1', stops: [{ ...stops[0], name: 'Other' }, stops[1]] },
    204,
  )
  assert.deepEqual(
    (await fleet()).buses.map((b) => b.id),
    ['B1', 'B3'],
  )
  await call('admin/buses', admin, { ...bus, id: 'B3', routeId: 'B1', enabled: false }, 204)
  assert.deepEqual(
    (await fleet()).buses.map((b) => b.id),
    ['B1'],
  )
  await call('admin/buses', admin, { ...bus, enabled: false }, 409)
  const cancel = { id: 'B1', trip: null, cancelled: true }
  await call('admin/cancel', admin, cancel, 409)
  await call('admin/cancel', admin, { ...cancel, confirmLoss: 2 }, 204)
  assert.equal((await fleet()).buses[0].status, 'Cancelled')
  await call('admin/cancel', admin, { ...cancel, cancelled: false }, 204)
  await call('admin/buses', admin, { ...bus, id: 'B2', direction: 'return', departure: '16:30' }, 204)
  db.exec('DELETE FROM notices')
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/example',
    keys: {
      p256dh: webpush.generateVAPIDKeys().publicKey,
      auth: require('node:crypto').randomBytes(16).toString('base64url'),
    },
  }
  await call(
    'push',
    student,
    { subscription: { ...subscription, endpoint: [subscription.endpoint] }, minutes: 5 },
    400,
  )
  await call('push', student, { subscription, minutes: 5 }, 204)
  assert.equal((await call('push', student)).minutes, 5)
  for (const id of ['B1', 'B2']) await call('admin/notices', admin, { bus: id, message: id }, 204)
  assert.deepEqual(
    (await fleet()).notices.map((n) => n.bus),
    ['B1'],
  )
  assert.deepEqual(
    messages.map((m) => m.path),
    ['/notifications'],
  )
  const pair = async (id) => ({
    authorization: 'Bearer ' + (await call('admin/device', admin, { id })).token,
  })
  const first = await pair('B1')
  const other = await pair('B2')
  await call('gps/start', student, {}, 401)
  const { trip, started } = await call('gps/start', first, {}, 201)
  assert.equal((await call('gps/start', first, {})).trip, trip)
  await call('admin/buses', admin, bus, 409)
  await call('admin/load', admin, { trip, passengers: 0 }, 204)
  assert.equal((await fleet()).buses[0].passengers, 0)
  const fix = { trip, at: started, lat: 16, lng: 81, speed: 30 }
  await call('gps/location', other, fix, 409)
  for (const invalid of [
    { at: started - 1 },
    { at: started + 60000 },
    { lat: 91 },
    { lng: null },
    { speed: -1 },
  ])
    await call('gps/location', first, { ...fix, ...invalid }, 400)
  await call('gps/location', first, fix, 204)
  await call('gps/location', first, fix, 409)
  await call('gps/location', first, { ...fix, at: started + 1 }, 429)
  await call('gps/location', first, { ...fix, lat: 40, at: started + 1000 }, 400)
  assert.equal((await fleet()).buses[0].reached, -1)
  await call('gps/location', first, { ...fix, at: started + 1000 }, 204)
  assert.deepEqual(
    messages.map((m) => m.path),
    ['/notifications', '/tracking'],
  )
  assert.equal(messages[1].bus, 'B1')
  assert.equal(messages[1].trip, trip)
  const { buses } = await fleet()
  assert.equal(buses.length, 1)
  assert.equal(buses[0].status, 'Live')
  assert.equal(buses[0].reached, 0)
  assert.equal(buses[0].stops[1].etaMinutes, 23)
  assert.equal(buses[0].device, undefined)
  for (const seconds of [1500, 1800, 5000]) {
    const past = stops.map((p, i) => ({ ...p, observedAt: started - 6000000 + i * seconds * 1000 }))
    db.prepare('INSERT INTO trips(bus,started,ended,stops) VALUES(?,?,?,?)').run(
      'B1',
      started - 6000000,
      started - 1,
      JSON.stringify(past),
    )
  }
  assert.equal((await fleet()).buses[0].stops[1].etaMinutes, 30)
  db.prepare('DELETE FROM trips WHERE ended IS NOT NULL').run()
  db.exec('UPDATE fixes SET at=at-60000')
  const stale = (await fleet()).buses[0]
  assert.equal(stale.status, 'Offline')
  assert.equal(stale.location, undefined)
  await call('gps/end', first, { trip }, 204)
  assert.equal((await fleet()).buses[0].status, 'Idle')
  await call('gps/start', first, {}, 201)
  await call('gps/location', first, fix, 409)
  const resumed = await call('gps/start', first, {})
  await call('gps/location', first, { ...fix, trip: resumed.trip, at: resumed.started, lat: 16.1 }, 204)
  await call(
    'gps/location',
    first,
    { ...fix, trip: resumed.trip, at: resumed.started + 1000, lat: 16.1 },
    204,
  )
  const skipped = (await fleet()).buses[0]
  assert.equal(skipped.reached, -1)
  assert.equal(skipped.stops[0].observedAt, undefined)
  assert.equal(skipped.stops[1].observedAt, undefined)
  assert.equal((await call('admin/records', admin)).trips[0].observed, 0)
  const missed = { trip: resumed.trip, index: 0 }
  await call('admin/skip', student, missed, 403)
  await call('admin/skip', admin, { ...missed, index: 1 }, 409)
  await call('admin/skip', admin, missed, 204)
  await call('admin/skip', admin, missed, 409)
  await call(
    'gps/location',
    first,
    { ...fix, trip: resumed.trip, at: resumed.started + 2000, lat: 16.1 },
    204,
  )
  const recovered = (await fleet()).buses[0]
  assert.equal(recovered.reached, 1)
  assert.equal(recovered.stops[0].observedAt, undefined)
  assert.equal(recovered.stops[1].observedAt, resumed.started + 1000)
  await call('admin/report', student, undefined, 403)
  const review = (await call('admin/report?bus=B1', admin)).find((t) => t.id === resumed.trip)
  assert.deepEqual(review.arrivals, [
    { name: 'A', status: 'Passed without confirmation', observedAt: null },
    { name: 'B', status: 'Confirmed', observedAt: resumed.started + 1000 },
  ])
  db.prepare('UPDATE fixes SET at=at-1860000 WHERE trip=?').run(resumed.trip)
  const restarted = await call('gps/start', first, {}, 201)
  assert.notEqual(restarted.trip, resumed.trip)
  const firstStatus = async () =>
    (await call('admin/report', admin)).find((t) => t.id === restarted.trip).arrivals[0].status
  assert.equal(await firstStatus(), 'Pending')
  assert.equal((await fleet()).buses[0].stops[1].observedAt, undefined)
  await call('admin/device', admin, { id: 'B1', revoke: true })
  assert.equal(await firstStatus(), 'No arrival recorded')
  await call('gps/start', first, {}, 401)
  await call('admin/assign', admin, { student: 's1', bus: 'B1', stop: null }, 204)
  assert.deepEqual((await fleet()).buses, [])
  assert.deepEqual((await fleet()).notices, [])
  await call('admin/assign', admin, { student: 's1', bus: 'B1', stop: 'A' }, 204)
  await call('admin/suspend', admin, { id: 'office', suspend: true }, 404)
  await call('admin/suspend', admin, { id: 's1', suspend: true }, 204)
  await call('fleet', student, undefined, 401)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM subscribers').get().n, 0)
  await call('auth/login', {}, { id: 's1', password }, 401)
  await call('admin/assign', admin, { student: 's1', bus: 'B1', stop: 'A' }, 400)
  assert.deepEqual((await call('admin/records', admin)).suspended, ['S1'])
  await call('admin/assign', admin, { student: 's2', bus: 'B1', stop: 'A' }, 204)
  await call('admin/suspend', admin, { id: 's1', suspend: false }, 204)
  const restored = await call('auth/login', {}, { id: 's1', password })
  assert.deepEqual((await call('fleet', restored)).buses, [])
})
