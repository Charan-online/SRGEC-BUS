const express = require('express')
const bcrypt = require('bcrypt')
const { randomBytes, createHash } = require('node:crypto')
const path = require('node:path')
const { validId } = require('./db')

const digest = (token) => createHash('sha256').update(token).digest('hex')
const sessionId = (req) =>
  digest(req.headers.cookie?.match(/(?:^|; *)sid=([a-f0-9]{64})(?:;|$)/)?.[1] || '')
function createApp(db, secure = process.env.NODE_ENV === 'production', pushTransport) {
  const app = express()
  app.disable('x-powered-by')
  const cookie = { httpOnly: true, secure, sameSite: 'strict', path: '/' }
  const fallback = bcrypt.hashSync(randomBytes(32).toString('hex'), 12)
  const attempts = new Map()
  const hashes = require('./loginQueue')()
  const lookup = db.prepare(
    'SELECT id,name,role FROM users JOIN sessions ON id=user_id WHERE digest=? AND expires>? AND NOT EXISTS (SELECT 1 FROM suspended WHERE student=id)',
  )
  const health = db.prepare(
    "SELECT count(*)=8 AS ok FROM sqlite_master WHERE type='table' AND name IN ('users','suspended','sessions','buses','assignments','trips','fixes','notices')",
  )
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    })
    next()
  })
  app.use(
    '/api',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      if (
        req.method === 'POST' &&
        req.path.startsWith('/admin/') &&
        req.path !== '/admin/import/preview'
      ) {
        res.once('finish', () => {
          if (res.statusCode < 300) app.locals.live.changed()
        })
      }
      if (
        !['GET', 'HEAD'].includes(req.method) &&
        (!req.is('application/json') || req.headers['sec-fetch-site'] === 'cross-site')
      )
        return res.status(403).json({ error: 'Invalid request' })
      next()
    },
    express.json({ limit: '32kb' }),
  )
  app.get('/api/health', (req, res) => {
    const result = health.get()
    res.status(result.ok === 1 ? 200 : 503).json(result)
  })
  app.post('/api/auth/login', async (req, res) => {
    const { id, password, remember } = req.body || {}
    if (!validId(id) || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72)
      return res.status(400).json({ error: 'Check your ID and password.' })
    const key = id.toUpperCase()
    if (!(await hashes.acquire(res))) {
      if (res.destroyed) return
      return res
        .set('Retry-After', '5')
        .status(503)
        .json({ error: 'Sign-in is busy. Try again in a few seconds.' })
    }
    let row, ok
    try {
      if (res.destroyed) return
      const now = Date.now()
      for (const [id, item] of attempts) if (item.until <= now) attempts.delete(id)
      const item = attempts.get(key) || { count: 0, until: now + 600000 }
      if (item.count >= 8 || attempts.size >= 5000)
        return res.status(429).json({ error: 'Too many attempts. Try again later.' })
      item.count++
      attempts.set(key, item)
      row = db
        .prepare(
          'SELECT * FROM users WHERE id=? AND NOT EXISTS (SELECT 1 FROM suspended WHERE student=id)',
        )
        .get(key)
      ok = await bcrypt.compare(password, row?.password || fallback)
    } finally {
      hashes.release()
    }
    if (res.destroyed) return
    const now = Date.now()
    if (
      !ok ||
      !row ||
      !db
        .prepare(
          'SELECT 1 FROM users WHERE id=? AND password=? AND NOT EXISTS (SELECT 1 FROM suspended WHERE student=id)',
        )
        .get(key, row.password)
    )
      return res.status(401).json({ error: 'Incorrect ID or password.' })
    if (row.role === 'admin' && !require('./mfa').verify(db, key, req.body.code))
      return res.status(401).json({ error: 'Enter a fresh six-digit office authenticator code.' })
    attempts.delete(key)
    const token = randomBytes(32).toString('hex')
    const ttl = remember === true && row.role !== 'admin' ? 604800000 : 28800000
    db.prepare('DELETE FROM sessions WHERE expires<=? OR digest=?').run(now, sessionId(req))
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), key, now + ttl)
    res
      .cookie('sid', token, { ...cookie, maxAge: ttl })
      .json({ id: key, name: row.name, role: row.role })
  })
  app.post('/api/auth/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE digest=?').run(sessionId(req))
    app.locals.live.revoke(sessionId(req))
    res.clearCookie('sid', cookie).sendStatus(204)
  })
  app.get('/api/auth/session', (req, res) => {
    res.json(lookup.get(sessionId(req), Date.now()) || null)
  })
  require('./fleet').devices(app, db)
  app.locals.live = require('./live')(db, lookup, sessionId, secure)
  require('./administration').setup(db)
  app.use('/api', (req, res, next) => {
    req.user = lookup.get(sessionId(req), Date.now())
    if (!req.user) return res.status(401).json({ error: 'Please sign in again.' })
    next()
  })
  app.get('/api/auth/me', (req, res) => res.json(req.user))
  app.locals.notify = require('./push')(app, db, sessionId, pushTransport)
  require('./administration').admin(app, db)
  require('./fleet').fleet(app, db)
  require('./office')(app, db)
  require('./accounts')(app, db, { cookie, hashes, sessionId, lookup })
  app.use('/admin', express.static(path.resolve(__dirname, '../frontend/admin-dashboard/dist')))
  app.use('/admin', (req, res) => res.sendStatus(404))
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint' }))
  const dist = path.resolve(__dirname, '../frontend/student-app/dist')
  app.use('/tracker', (req, res) => res.sendStatus(404))
  app.use(express.static(dist))
  app.use('/assets', (req, res) => res.sendStatus(404))
  app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (!err.status) console.error(err.code || err.name)
    res.status(err.status || 500).json({ error: err.status ? 'Invalid request' : 'Service unavailable' })
  })
  return app
}
module.exports = { createApp }
