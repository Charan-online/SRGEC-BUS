const bcrypt = require('bcrypt')
const { validId } = require('./db')

const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '')
const match = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase()

function review(db, rows, preview) {
  const existing = db.prepare('SELECT 1 FROM users WHERE id=?')
  const stops = db
    .prepare(
      `SELECT DISTINCT b.routeId AS route,json_extract(j.value,'$.name') AS stop
    FROM routed b,json_each(b.stops) j WHERE b.enabled=1`,
    )
    .all()
  const seen = new Set()
  return rows.map((input) => {
    const id = clean(input?.id).toUpperCase()
    const name = clean(input?.name)
    const row = { id, name, route: clean(input?.route), stop: clean(input?.stop) }
    const invalid = (error) => ({ ...row, error })
    if (!validId(id)) return invalid('Invalid student ID')
    if (existing.get(id)) return { ...row, skipped: true, error: 'Already registered' }
    if (seen.has(id)) return { ...row, skipped: true, error: 'Repeated ID' }
    seen.add(id)
    if (!name || name.length > 100) return invalid('Check student name')
    const password = input.password
    if (
      !(preview && (password == null || password === '')) &&
      (typeof password !== 'string' || password.trim().length < 12 || Buffer.byteLength(password) > 72)
    )
      return invalid('Password must be at least 12 characters and at most 72 bytes')
    if (!row.route && !row.stop && input.unassigned === true) return row
    if (!row.route && !row.stop && !preview && input.unassigned === undefined) return row
    if (!row.stop) return invalid('Choose a boarding stop')
    const options = stops.filter(
      (s) => match(s.stop, row.stop) && (!row.route || match(s.route, row.route)),
    )
    if (!options.length) return invalid('Unknown route or stop')
    if (options.length > 1) return invalid('Choose a matching route')
    return { ...row, ...options[0] }
  })
}

function studentImport(app, db) {
  app.post(['/api/admin/import', '/api/admin/import/preview'], async (req, res) => {
    const rows = req.body?.rows
    const bad = (error) => res.status(400).json({ error })
    if (!Array.isArray(rows) || !rows.length || rows.length > 50) return bad('Choose 1 to 50 students.')
    const preview = req.path.endsWith('/preview')
    const checked = review(db, rows, preview)
    if (preview) return res.json(checked)
    const index = checked.findIndex((r) => r.error)
    if (index >= 0) return bad(checked[index].error + ' on row ' + (index + 2))
    const hashes = []
    for (const row of rows) {
      if (res.destroyed) return
      hashes.push(await bcrypt.hash(row.password, 12))
    }
    if (res.destroyed) return
    db.exec('BEGIN IMMEDIATE')
    try {
      const current = review(db, rows, false)
      if (JSON.stringify(current) !== JSON.stringify(checked)) {
        db.exec('ROLLBACK')
        return bad('Records changed. Review the remaining students again.')
      }
      const insert = db.prepare("INSERT INTO users VALUES(?,?,?,'student')")
      const assign = db.prepare('INSERT INTO assignments VALUES(?,?,?)')
      for (const [i, row] of checked.entries()) {
        insert.run(row.id, row.name, hashes[i])
        if (row.route) assign.run(row.id, row.route, row.stop)
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    res.sendStatus(204)
  })
}
module.exports = { studentImport, review }
