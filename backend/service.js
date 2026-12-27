const { validId } = require('./db')
function setup(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS service(bus TEXT PRIMARY KEY REFERENCES buses(id),direction TEXT DEFAULT 'college',departure TEXT DEFAULT '',cancelled INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS loads(trip INTEGER PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE, passengers INTEGER, updated INTEGER);
    CREATE VIEW IF NOT EXISTS coverage AS SELECT DISTINCT e.student,b.routeId FROM eligible e
      JOIN routed b ON b.id=e.bus LEFT JOIN service s ON s.bus=b.id
      WHERE coalesce(s.cancelled,0)=0 AND coalesce(s.direction,'college')='college';
  `)
}
function change(db, req, res, write) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const snapshot = () =>
      new Set(
        db
          .prepare('SELECT * FROM coverage')
          .all()
          .map((r) => r.student + '/' + r.routeId),
      )
    const before = snapshot()
    write()
    const after = snapshot()
    const lost = [...before].filter((k) => !after.has(k))
    if (lost.length && req.body.confirmLoss !== lost.length) {
      db.exec('ROLLBACK')
      return res.status(409).json({
        loss: lost.length,
        error:
          lost.length +
          ' student route enrolment(s) will lose their last enabled college service. Continue?',
      })
    }
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  res.sendStatus(204)
  return true
}
function manage(app, db) {
  app.post('/api/admin/load', (req, res) => {
    const { trip, passengers } = req.body || {}
    if (
      !Number.isSafeInteger(trip) ||
      !Number.isInteger(passengers) ||
      passengers < 0 ||
      passengers > 999
    )
      return res.status(400).json({ error: 'Check passenger count.' })
    if (!db.prepare('SELECT id FROM trips WHERE id=? AND ended IS NULL').get(trip))
      return res.status(409).json({ error: 'Trip ended.' })
    db.prepare('INSERT OR REPLACE INTO loads VALUES(?,?,?)').run(trip, passengers, Date.now())
    res.sendStatus(204)
  })
  app.post('/api/admin/cancel', (req, res) => {
    const { id, trip, cancelled } = req.body || {}
    if (
      !validId(id) ||
      typeof cancelled !== 'boolean' ||
      !db.prepare('SELECT id FROM buses WHERE id=?').get(id)
    )
      return res.status(400).json({ error: 'Check bus.' })
    const active = db.prepare('SELECT id FROM trips WHERE bus=? AND ended IS NULL').get(id)
    if ((active?.id ?? null) !== trip)
      return res.status(409).json({ error: 'Journey changed. Refresh Fleet.' })
    const message =
      'Bus ' + id + (cancelled ? ' service cancelled until further notice.' : ' service restored.')
    const committed = change(db, req, res, () => {
      db.prepare(
        'INSERT INTO service(bus,cancelled) VALUES(?,?) ON CONFLICT(bus) DO UPDATE SET cancelled=excluded.cancelled',
      ).run(id, +cancelled)
      if (cancelled && active) db.prepare('UPDATE trips SET ended=? WHERE id=?').run(Date.now(), trip)
      db.prepare('INSERT INTO notices(bus,message,at) VALUES(?,?,?)').run(id, message, Date.now())
    })
    if (committed === true) app.locals.notify(id)
  })
}
module.exports = { setup, change, manage }
