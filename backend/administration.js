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
  require('./studentImport').studentImport(app, db)
}
module.exports = { setup, admin }
