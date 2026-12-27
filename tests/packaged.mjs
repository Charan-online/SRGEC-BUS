import { createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'

export async function startRelease(password) {
  const archive = resolve('dist/srgec-node.tar.gz')
  const expected = readFileSync(archive + '.sha256', 'utf8').split(' ')[0]
  assert.equal(createHash('sha256').update(readFileSync(archive)).digest('hex'), expected)
  const dir = mkdtempSync(join(tmpdir(), 'srgec-package-'))
  const file = join(dir, 'test.sqlite')
  const env = { ...process.env, NODE_ENV: 'production', DB_PATH: file, HOST: '127.0.0.1', PORT: '0' }
  let server, closed, db
  async function close() {
    if (server?.exitCode === null) server.kill()
    if (closed) await closed
    db?.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
  try {
    execFileSync('tar', ['-xzf', archive, '-C', dir])
    execFileSync(
      process.execPath,
      [
        process.env.npm_execpath,
        'ci',
        '--prefix',
        'backend',
        '--omit=dev',
        '--no-audit',
        '--no-fund',
        '--prefer-offline',
      ],
      { cwd: dir, env, stdio: 'inherit' },
    )
    execFileSync(process.execPath, ['backend/db.js', 'office', 'Test Office', 'admin'], {
      cwd: dir,
      env: { ...env, ACCOUNT_PASSWORD: password },
    })
    server = spawn(process.execPath, ['backend/server.js'], {
      cwd: dir,
      env,
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    closed = once(server, 'close')
    for await (const line of createInterface({ input: server.stdout })) {
      const port = Number(line.match(/Listening on port (\d+)/)?.[1])
      if (!port) continue
      db = new DatabaseSync(file, { readOnly: true })
      return { port, db, close }
    }
    throw Error('Packaged server did not start')
  } catch (error) {
    await close()
    throw error
  }
}
