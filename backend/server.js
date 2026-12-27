require('dotenv').config()
const { openDatabase } = require('./db')
const { createApp } = require('./app')
if (process.env.NODE_ENV === 'production' && !require('node:path').isAbsolute(process.env.DB_PATH || ''))
  throw Error('Set DB_PATH on a persistent volume')
if (process.env.NODE_ENV === 'production') require('./readiness').verifyBundles()
const db = openDatabase()
const app = createApp(db)
function prune() {
  const now = Date.now()
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(now)
  db.prepare('DELETE FROM forecasts WHERE created<?').run(now - 30 * 86400000)
  db.prepare('DELETE FROM fixes WHERE at<?').run(now - 7 * 86400000)
}
prune()
const expireTrips = () => {
  if (require('./fleet').closeAbandoned(db, Date.now())) app.locals.live.changed()
}
expireTrips()
const idle = setInterval(expireTrips, 60000).unref()
const cleanup = setInterval(prune, 3600000)
cleanup.unref()
const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
const server = app.listen(port, host, (error) => {
  if (error) {
    clearInterval(cleanup)
    db.close()
    console.error(
      error.code === 'EADDRINUSE'
        ? 'Port ' +
            port +
            ' is already in use on ' +
            host +
            '. Check whether SRGEC BUS is already running.'
        : 'Could not start SRGEC BUS: ' + error.message,
    )
    process.exitCode = 1
    return
  }
  console.log('Listening on port', server.address().port)
})
app.locals.live.attach(server)
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () => {
    clearInterval(idle)
    clearInterval(cleanup)
    app.locals.live.close()
    server.close(() => db.close())
  })
