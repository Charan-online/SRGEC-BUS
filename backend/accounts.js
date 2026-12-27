const bcrypt = require('bcrypt')
const { validId } = require('./db')

function accounts(app, db, { cookie, hashes, sessionId, lookup }) {
  const failures = new Map()
  app.post('/api/auth/password', async (req, res) => {
    const { current, password } = req.body || {}
    const key = req.user.id
    if (
      typeof current !== 'string' ||
      !current ||
      Buffer.byteLength(current) > 72 ||
      typeof password !== 'string' ||
      password.trim().length < 12 ||
      Buffer.byteLength(password) > 72 ||
      password === current
    )
      return res
        .status(400)
        .json({ error: 'Choose a different password with at least 12 characters and at most 72 bytes.' })
    if (!(await hashes.acquire(res))) {
      if (res.destroyed) return
      return res.status(503).json({ error: 'Service busy. Please try again.' })
    }
    try {
      const now = Date.now()
      const limit = failures.get(key)
      const attempt = limit?.until > now ? limit : { count: 0, until: now + 600000 }
      if (attempt.count >= 8) return res.status(429).json({ error: 'Try again in 10 minutes.' })
      attempt.count++
      failures.set(key, attempt)
      const { password: old } = db.prepare('SELECT password FROM users WHERE id=?').get(key)
      if (!(await bcrypt.compare(current, old)))
        return res.status(400).json({ error: 'Current password is incorrect.' })
      const next = await bcrypt.hash(password, 12)
      if (!lookup.get(sessionId(req), Date.now()) || res.destroyed)
        return res.status(401).json({ error: 'Sign in again.' })
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = db
          .prepare('UPDATE users SET password=? WHERE id=? AND password=?')
          .run(next, key, old)
        if (!result.changes) {
          db.exec('ROLLBACK')
          return res.status(409).json({ error: 'Password already changed. Sign in again.' })
        }
        db.prepare('DELETE FROM sessions WHERE user_id=?').run(key)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      failures.delete(key)
      res.clearCookie('sid', cookie).sendStatus(204)
    } finally {
      hashes.release()
    }
  })

  // This router is registered after the admin role check in fleet.js.
  app.post('/api/admin/suspend', (req, res) => {
    const { id, suspend } = req.body || {}
    if (!validId(id) || typeof suspend !== 'boolean')
      return res.status(400).json({ error: 'Check the account and requested status.' })
    const key = id.toUpperCase()
    if (!db.prepare("SELECT id FROM users WHERE id=? AND role='student'").get(key))
      return res.status(404).json({ error: 'Student not found.' })
    db.exec('BEGIN IMMEDIATE')
    try {
      if (suspend) {
        db.prepare('INSERT OR IGNORE INTO suspended VALUES (?,?)').run(key, Date.now())
        db.prepare('DELETE FROM assignments WHERE student=?').run(key)
        db.prepare('DELETE FROM sessions WHERE user_id=?').run(key)
      } else {
        db.prepare('DELETE FROM suspended WHERE student=?').run(key)
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    res.sendStatus(204)
  })
}
module.exports = accounts
