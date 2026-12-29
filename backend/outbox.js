// One worker per SQLite application. A lease lets an interrupted send resume after restart.
module.exports = function outbox(db, send, vapidDetails) {
  const take = db.prepare(`UPDATE delivery SET due=?, attempts=attempts+1
   WHERE id=(SELECT id FROM delivery WHERE due<=? ORDER BY due,id LIMIT 1)
   RETURNING *`)
  const recipient = db.prepare(`SELECT p.payload,p.endpoint FROM subscribers p
   JOIN sessions s ON s.digest=p.sid WHERE p.sid=? AND s.expires>?
   AND NOT EXISTS(SELECT 1 FROM suspended WHERE student=s.user_id)
   AND (? IS NULL OR EXISTS(SELECT 1 FROM eligible WHERE student=s.user_id AND bus=? AND (? IS NULL OR stop=?)))`)
  const drop = db.prepare('DELETE FROM delivery WHERE id=?')
  const full = db.prepare(`SELECT 1 FROM loads l JOIN trips t ON t.id=l.trip
    JOIN buses b ON b.id=t.bus WHERE l.trip=? AND l.updated>? AND l.passengers>=b.capacity`)
  let active = 0
  const stats = { delivered: 0, retried: 0, discarded: 0 }
  async function deliver(job) {
    const now = Date.now()
    const ttl = Math.floor((job.expires - now) / 1000)
    const sub = recipient.get(job.sid, now, job.bus, job.bus, job.stop, job.stop)
    const activeTrip =
      !job.trip ||
      db
        .prepare(
          `SELECT 1 FROM trips t, json_each(t.stops) stop
     WHERE t.id=? AND t.ended IS NULL AND stop.key>t.reached
     AND json_extract(stop.value,'$.name')=?`,
        )
        .get(job.trip, job.stop)
    if (!sub || !activeTrip || ttl <= 0) {
      stats.discarded++
      return drop.run(job.id)
    }
    if (job.trip && full.get(job.trip, now - 300000)) {
      // A future GPS update can issue a fresh reminder if seats become available again.
      db.prepare('DELETE FROM reminders WHERE sid=? AND trip=?').run(job.sid, job.trip)
      stats.discarded++
      return drop.run(job.id)
    }
    try {
      await send(JSON.parse(sub.payload), job.message, { TTL: ttl, timeout: 8000, vapidDetails })
    } catch (error) {
      if (!db.isOpen) return
      if ([404, 410].includes(error.statusCode)) {
        db.prepare('DELETE FROM subscribers WHERE sid=? AND endpoint=?').run(job.sid, sub.endpoint)
      } else if (job.attempts < 5 && Date.now() + 2000 < job.expires) {
        stats.retried++
        db.prepare('UPDATE delivery SET due=? WHERE id=?').run(
          Date.now() + 1000 * 2 ** job.attempts,
          job.id,
        )
        return
      }
      stats.discarded++
      drop.run(job.id)
      return
    }
    if (db.isOpen) drop.run(job.id)
    stats.delivered++
  }
  function drain() {
    if (!db.isOpen) return
    while (active < 8) {
      const now = Date.now()
      const job = take.get(now + 15000, now)
      if (!job) break
      active++
      deliver(job)
        .catch(() => console.error('Push delivery failed'))
        .finally(() => {
          active--
          drain()
        })
    }
  }
  const timer = setInterval(() => {
    if (!db.isOpen) return clearInterval(timer)
    if (db.prepare('SELECT 1 FROM delivery WHERE due<=? LIMIT 1').get(Date.now())) drain()
  }, 1000)
  timer.unref()
  return { drain, stats }
}
