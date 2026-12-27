// Append migrations here. Existing installations already manage the baseline tables.
const steps = [
  `CREATE TABLE admin_mfa (
    account TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret TEXT NOT NULL, last_counter INTEGER NOT NULL
  )`,
  `CREATE TABLE delivery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sid TEXT NOT NULL REFERENCES subscribers(sid) ON DELETE CASCADE,
    bus TEXT, trip INTEGER, stop TEXT, message TEXT NOT NULL,
    expires INTEGER NOT NULL, due INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX delivery_due ON delivery(due);`,
  `CREATE TABLE forecasts (
    trip INTEGER REFERENCES trips(id) ON DELETE CASCADE,
    position INTEGER, predicted INTEGER NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(trip,position)
  );
  CREATE INDEX forecast_age ON forecasts(created);`,
]

module.exports = function migrate(db) {
  db.exec('BEGIN IMMEDIATE')
  try {
    db.exec(
      'CREATE TABLE IF NOT EXISTS schema_history(version INTEGER PRIMARY KEY, applied INTEGER NOT NULL)',
    )
    const version = db
      .prepare('SELECT coalesce(max(version),0) AS current FROM schema_history')
      .get().current
    if (version > steps.length) throw Error('Database requires a newer release')
    for (let i = version; i < steps.length; i++) {
      db.exec(steps[i])
      db.prepare('INSERT INTO schema_history VALUES(?,?)').run(i + 1, Date.now())
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
