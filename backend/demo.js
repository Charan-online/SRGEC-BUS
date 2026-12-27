const { randomBytes, createHash } = require('node:crypto')
const { openDatabase, createUser } = require('./db')
const { createApp } = require('./app')

async function startDemo(port = 0) {
  if (process.env.NODE_ENV === 'production') throw Error('Demo is for local development only.')
  const db = openDatabase(':memory:')
  const app = createApp(db, false, async () => {})
  const password = randomBytes(12).toString('hex')
  const token = randomBytes(32).toString('hex')
  const stops = ['Station', 'Library', 'Campus'].map((name, i) => ({
    name,
    lat: 16.35 + i * 0.01,
    lng: 81.04 + i * 0.005,
  }))
  await createUser(db, { id: 'OFFICE', role: 'admin', name: 'Demo Office', password })
  await createUser(db, { id: 'STUDENT', role: 'student', name: 'Demo Student', password })
  db.prepare(
    "INSERT INTO buses(id,driver,capacity,stops,device) VALUES('B12','Demo Driver',42,?,?)",
  ).run(JSON.stringify(stops), createHash('sha256').update(token).digest('hex'))
  db.exec("INSERT INTO assignments VALUES('STUDENT','B12','Library')")
  const now = Date.now()
  const history = stops.map((s, i) => (i === 1 ? s : { ...s, observedAt: now - 3600000 + i * 180000 }))
  db.prepare("INSERT INTO trips(bus,started,ended,stops,reached) VALUES('B12',?,?,?,2)").run(
    now - 3610000,
    now - 3200000,
    JSON.stringify(history),
  )
  const server = app.listen(port, '127.0.0.1')
  app.locals.live.attach(server)
  await require('node:events').once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  async function post(action, body = {}) {
    const response = await fetch(url + '/api/gps/' + action, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw Error('Demo GPS ' + action + ' returned ' + response.status)
    if (response.status !== 204) return response.json()
  }
  let timer,
    closed = false
  function close() {
    closed = true
    clearTimeout(timer)
    app.locals.live.close()
    server.close(() => db.close())
  }
  async function begin() {
    const { trip, started } = await post('start')
    async function tick() {
      if (closed) return
      const at = Date.now()
      const progress = Math.min(2, (at - started) / 180000)
      await post('location', {
        trip,
        at,
        lat: 16.35 + progress * 0.01,
        lng: 81.04 + progress * 0.005,
        speed: 24,
      })
      if (at - started >= 370000) {
        await post('end', { trip })
        return begin()
      }
      if (!closed)
        timer = setTimeout(
          () =>
            tick().catch((error) => {
              if (!closed)
                console.warn(error.message + '. Simulation paused. Restart the demo to reset.')
            }),
          4000,
        )
    }
    await tick()
  }
  try {
    await begin()
  } catch (error) {
    close()
    throw error
  }
  return { url, password, close }
}
module.exports = { startDemo }
if (require.main === module)
  Promise.resolve()
    .then(() => {
      require('./readiness').verifyBundles()
      return startDemo()
    })
    .then(({ url, password, close }) => {
      console.log(
        'Simulated service only. Open',
        url,
        'in separate browser profiles for STUDENT and OFFICE.',
      )
      console.log('Temporary password for both accounts:', password)
      process.once('SIGINT', close)
      process.once('SIGTERM', close)
    })
    .catch((error) => {
      console.error(error.message)
      process.exitCode = 1
    })
