const { validId } = require('./db')
const bcrypt = require('bcrypt')
const validPassword = (p) => typeof p === 'string' && p.trim().length >= 12 && Buffer.byteLength(p) <= 72
function setup(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,at INTEGER,actor TEXT,action TEXT,target TEXT,status INTEGER);
  `)
}

function admin(app, db) {
  app.use('/api/admin', (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' })
    if (req.method === 'POST') {
      const body = req.body || {}
      const target = body.student ?? body.id ?? body.bus ?? body.trip ?? body.rows?.length ?? 'all'
      const action = req.path.slice(1, 65)
      res.once('finish', () => {
        if (db.isOpen)
          db.prepare('INSERT INTO audit(at,actor,action,target,status) VALUES(?,?,?,?,?)').run(
            Date.now(),
            req.user.id,
            action,
            String(target).slice(0, 64),
            res.statusCode,
          )
      })
    }
    next()
  })
  app.get('/api/admin/report', (req, res) => {
    const { bus = '', from = '0', to = '8640000000000000' } = req.query
    if (typeof bus !== 'string' || !Number.isFinite(+from) || !Number.isFinite(+to) || +from >= +to)
      return res.status(400).json({ error: 'Check date range' })
    const rows = db
      .prepare(
        `SELECT id,bus,started,ended,reached,stops FROM trips WHERE started>=? AND started<? AND (?='' OR bus=?) ORDER BY started DESC LIMIT 1001`,
      )
      .all(+from, +to, bus, bus)
    if (rows.length > 1000) return res.status(400).json({ error: 'Over 1000 trips. Narrow the dates.' })
    res.json(
      rows.map(({ stops, ...t }) => {
        const route = JSON.parse(stops)
        const arrivals = route.map(({ name, observedAt }, index) => ({
          name,
          observedAt: observedAt ?? null,
          status:
            observedAt != null
              ? 'Confirmed'
              : index <= t.reached
                ? 'Passed without confirmation'
                : t.ended == null
                  ? 'Pending'
                  : 'No arrival recorded',
        }))
        return {
          ...t,
          arrivals,
          total: route.length,
          observed: arrivals.filter((s) => s.observedAt != null).length,
        }
      }),
    )
  })
  app.post('/api/admin/import', async (req, res) => {
    const rows = req.body?.rows
    const bad = (error) => res.status(400).json({ error })
    if (!Array.isArray(rows) || !rows.length || rows.length > 50) return bad('Choose 1 to 50 students.')
    const seen = new Set()
    const exists = db.prepare('SELECT id FROM users WHERE id=?')
    function check() {
      seen.clear()
      for (const [i, r] of rows.entries()) {
        if (
          !validId(r?.id) ||
          typeof r.name !== 'string' ||
          !r.name.trim() ||
          r.name.length > 100 ||
          !validPassword(r.password)
        )
          return 'Invalid student on row ' + (i + 2)
        const key = r.id.toUpperCase()
        if (seen.has(key) || exists.get(key)) return 'Duplicate ID on row ' + (i + 2)
        seen.add(key)
        if (
          (r.route || r.stop) &&
          (!validId(r.route) ||
            typeof r.stop !== 'string' ||
            !db
              .prepare(
                `SELECT 1 FROM routed b,json_each(b.stops) j
          WHERE b.enabled=1 AND b.routeId=? AND json_extract(j.value,'$.name')=?`,
              )
              .get(r.route, r.stop))
        )
          return 'Unknown route or stop on row ' + (i + 2)
      }
    }
    const error = check()
    if (error) return bad(error)
    const hashes = []
    for (const r of rows) {
      if (res.destroyed) return
      hashes.push(await bcrypt.hash(r.password, 12))
    }
    const changed = check()
    if (changed) return bad(changed)
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const [i, r] of rows.entries()) {
        const key = r.id.toUpperCase()
        db.prepare("INSERT INTO users VALUES(?,?,?,'student')").run(key, r.name.trim(), hashes[i])
        if (r.route) db.prepare('INSERT INTO assignments VALUES(?,?,?)').run(key, r.route, r.stop)
      }
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    res.sendStatus(204)
  })
}
module.exports = { setup, admin }
