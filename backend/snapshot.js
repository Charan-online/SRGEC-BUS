const { DatabaseSync } = require('node:sqlite')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

function verify(db) {
  if (
    db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
    db.prepare('PRAGMA foreign_key_check').get()
  )
    throw Error('Database consistency check failed')
  for (const table of ['users', 'sessions', 'buses', 'assignments', 'trips', 'fixes', 'notices']) {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))
      throw Error('Missing table ' + table)
  }
}

function snapshot(source, target, restore = false) {
  if (!source || !target || !fs.statSync(source).isFile())
    throw Error('Specify an existing database and a new destination')
  const dest = path.resolve(target)
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    if (fs.existsSync(dest + suffix)) throw Error('Destination already exists. Use a new path.')
  }
  const tmp = dest + '.' + randomUUID() + '.tmp'
  fs.closeSync(fs.openSync(tmp, 'wx', 0o600))
  try {
    const original = new DatabaseSync(source, { readOnly: true })
    try {
      original.prepare('VACUUM INTO ?').run(tmp)
    } finally {
      original.close()
    }
    const copy = new DatabaseSync(tmp)
    try {
      verify(copy)
      copy.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; DELETE FROM sessions;')
      if (copy.prepare("SELECT 1 FROM sqlite_master WHERE name='drivers'").get())
        copy.exec('UPDATE drivers SET token=NULL,expires=NULL')
      if (restore) {
        copy.exec('UPDATE buses SET device=NULL')
        copy.prepare('UPDATE trips SET ended=? WHERE ended IS NULL').run(Date.now())
      }
      verify(copy)
    } finally {
      copy.close()
    }
    fs.linkSync(tmp, dest)
  } finally {
    fs.unlinkSync(tmp)
  }
}
module.exports = { snapshot }
if (require.main === module) {
  require('dotenv').config()
  const [mode, file] = process.argv.slice(2)
  const db = process.env.DB_PATH
  if (!db || !file || !['backup', 'restore'].includes(mode))
    throw Error('Set DB_PATH and use node backend/snapshot.js backup|restore FILE')
  if (mode === 'backup') snapshot(db, file)
  else snapshot(file, db, true)
  console.log('Verified ' + mode + ' complete')
}
