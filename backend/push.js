const webpush = require('web-push')

function valid(sub) {
  try {
    if (
      typeof sub?.endpoint !== 'string' ||
      typeof sub.keys?.p256dh !== 'string' ||
      typeof sub.keys?.auth !== 'string'
    )
      return false
    const url = new URL(sub.endpoint)
    return (
      sub.endpoint.length < 2048 &&
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
        url.hostname,
      ) &&
      /^[\w-]{87}$/.test(sub.keys.p256dh) &&
      /^[\w-]{22}$/.test(sub.keys.auth)
    )
  } catch {
    return false
  }
}

module.exports = function notifications(
  app,
  db,
  sessionId,
  send = webpush.sendNotification.bind(webpush),
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS vapid(id INTEGER PRIMARY KEY, publicKey TEXT, privateKey TEXT);
    CREATE TABLE IF NOT EXISTS subscribers(
      sid TEXT PRIMARY KEY REFERENCES sessions(digest) ON DELETE CASCADE,
      endpoint TEXT UNIQUE, payload TEXT, minutes INTEGER);
    CREATE TABLE IF NOT EXISTS reminders(
      sid TEXT REFERENCES subscribers(sid) ON DELETE CASCADE,
      trip INTEGER, PRIMARY KEY(sid,trip));
  `)
  if (!db.prepare('SELECT id FROM vapid WHERE id=1').get()) {
    const keys = webpush.generateVAPIDKeys()
    db.prepare('INSERT OR IGNORE INTO vapid VALUES(1,?,?)').run(keys.publicKey, keys.privateKey)
  }
  const keys = db.prepare('SELECT publicKey,privateKey FROM vapid WHERE id=1').get()
  const vapidDetails = { ...keys, subject: 'https://github.com/Charan-online/SRGEC-BUS' }
  app.get('/api/push', (req, res) => {
    const active = db.prepare('SELECT minutes FROM subscribers WHERE sid=?').get(sessionId(req))
    res.json({ publicKey: keys.publicKey, minutes: active?.minutes })
  })
  app.post('/api/push', (req, res) => {
    const { subscription, minutes } = req.body || {}
    const sid = sessionId(req)
    if (subscription === null) db.prepare('DELETE FROM subscribers WHERE sid=?').run(sid)
    else {
      if (req.user.role !== 'student' || !valid(subscription) || ![5, 10].includes(minutes))
        return res.status(400).json({ error: 'Invalid subscription' })
      const {
        endpoint,
        keys: { p256dh, auth },
      } = subscription
      db.prepare('DELETE FROM subscribers WHERE (endpoint=? AND sid<>?) OR (sid=? AND endpoint<>?)').run(
        endpoint,
        sid,
        sid,
        endpoint,
      )
      db.prepare(
        `INSERT INTO subscribers VALUES(?,?,?,?) ON CONFLICT(sid) DO UPDATE SET
        endpoint=excluded.endpoint,payload=excluded.payload,minutes=excluded.minutes`,
      ).run(sid, endpoint, JSON.stringify({ endpoint, keys: { p256dh, auth } }), minutes)
    }
    res.sendStatus(204)
  })
  const recipients = db.prepare(`SELECT p.*,a.stop FROM subscribers p JOIN sessions s ON s.digest=p.sid
    LEFT JOIN eligible a ON a.student=s.user_id AND a.bus=?
    WHERE s.expires>? AND (? IS NULL OR a.stop IS NOT NULL)`)
  const claim = db.prepare('INSERT OR IGNORE INTO reminders VALUES(?,?)')
  const queue = require('./outbox')(db, send, vapidDetails)
  app.locals.delivery = queue.stats
  const enqueue = db.prepare(
    'INSERT INTO delivery(sid,bus,trip,stop,message,expires,due) VALUES(?,?,?,?,?,?,?)',
  )
  return (bus, trip, estimates, at) => {
    const rows = recipients.all(bus, Date.now(), bus)
    if (!rows.length) return
    const stops = trip ? estimates() : []
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const row of rows) {
        let message = {
          title: 'Transport office',
          body: 'A new announcement is available.',
          path: '/notifications',
        }
        if (trip) {
          const eta = stops.find((s) => s.name === row.stop)?.etaMinutes
          if (eta == null || eta > row.minutes || !claim.run(row.sid, trip).changes) continue
          message = {
            title: 'Bus approaching',
            body: 'Bus ' + bus + ' is about ' + Math.max(1, eta) + ' min away. Check tracking.',
            path: '/tracking',
            bus,
            trip,
          }
        }
        const until = trip ? at + 45000 : Date.now() + 3600000
        enqueue.run(
          row.sid,
          bus ?? null,
          trip ?? null,
          trip ? row.stop : null,
          JSON.stringify({ ...message, until }),
          until,
          Date.now(),
        )
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    queue.drain()
  }
}
