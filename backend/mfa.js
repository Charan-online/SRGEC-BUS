const { TOTP, Secret } = require('otpauth')

function verify(db, account, code) {
  const row = db.prepare('SELECT secret FROM admin_mfa WHERE account=?').get(account)
  if (!row) return true
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return false
  const timestamp = Date.now()
  const delta = new TOTP({ secret: row.secret }).validate({ token: code, timestamp, window: 1 })
  if (delta === null) return false
  const counter = Math.floor(timestamp / 30000) + delta
  return (
    db
      .prepare('UPDATE admin_mfa SET last_counter=? WHERE account=? AND last_counter<?')
      .run(counter, account, counter).changes === 1
  )
}
module.exports = { verify }

async function enroll() {
  require('dotenv').config()
  const account = process.argv[2]?.toUpperCase()
  if (!account || !process.stdin.isTTY || !process.stdout.isTTY)
    throw Error('Use a private interactive terminal with an administrator ID.')
  if (
    process.env.NODE_ENV === 'production' &&
    !require('node:path').isAbsolute(process.env.DB_PATH || '')
  )
    throw Error('Set DB_PATH')
  const db = require('./db').openDatabase()
  const terminal = require('node:readline/promises').createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  try {
    if (!db.prepare("SELECT 1 FROM users WHERE role='admin' AND id=?").get(account))
      throw Error('Unknown administrator')
    const secret = new Secret({ size: 20 })
    console.log(
      'Add a time-based account for SRGEC BUS / ' + account + ' with this private setup key:',
      secret.base32,
    )
    const code = await terminal.question('Enter the six-digit code to enable or replace MFA: ')
    db.exec('BEGIN IMMEDIATE')
    db.prepare('INSERT OR REPLACE INTO admin_mfa VALUES(?,?,-1)').run(account, secret.base32)
    if (!verify(db, account, code.trim())) throw Error('Invalid code. No change made.')
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(account)
    db.exec('COMMIT')
    console.log('MFA enabled. Sign in with the next code.')
  } finally {
    terminal.close()
    db.close()
  }
}
if (require.main === module)
  enroll().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
