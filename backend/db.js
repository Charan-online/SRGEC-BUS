const { DatabaseSync } = require('node:sqlite')
const bcrypt = require('bcrypt')

function openDatabase(file = process.env.DB_PATH || 'srgec.sqlite') {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','student'))
    );
    CREATE TABLE IF NOT EXISTS suspended (
      student TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, since INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
  `)
  require('./migrations')(db)
  return db
}

const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(id)
async function createUser(db, { id, name, password, role }) {
  if (
    !validId(id) ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 100 ||
    !['student', 'admin'].includes(role) ||
    typeof password !== 'string' ||
    password.trim().length < 12 ||
    Buffer.byteLength(password) > 72
  ) {
    throw Error(
      'Invalid account. Use a valid ID, name, role and password of 12 characters or more (72 bytes maximum).',
    )
  }
  const hash = await bcrypt.hash(password, 12)
  db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id.toUpperCase(), name.trim(), hash, role)
}
module.exports = { openDatabase, createUser, validId }

if (require.main === module) {
  require('dotenv').config()
  if (
    process.env.NODE_ENV === 'production' &&
    !require('node:path').isAbsolute(process.env.DB_PATH || '')
  )
    throw Error('Set DB_PATH')
  const [id, name, role] = process.argv.slice(2)
  const db = openDatabase()
  createUser(db, { id, name, role, password: process.env.ACCOUNT_PASSWORD })
    .catch((error) => {
      console.error(error.message)
      process.exitCode = 1
    })
    .finally(() => db.close())
}
