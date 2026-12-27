import { createServer } from 'node:net'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { request } from 'playwright'
import assert from 'node:assert/strict'

async function freePort() {
  const listener = createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const { port } = listener.address()
  await new Promise((done) => listener.close(done))
  return port
}

export async function localProxy(executable, upstream, dir) {
  const port = await freePort()
  const origin = 'https://127.0.0.1:' + port
  const file = join(dir, 'Caddyfile')
  const config = readFileSync('deployment/Caddyfile', 'utf8')
  assert.ok(config.includes('reverse_proxy app:3000'))
  writeFileSync(
    file,
    `{
  admin off
  auto_https disable_redirects
  skip_install_trust
  persist_config off
  default_bind 127.0.0.1
}
` + config.replace('app:3000', '127.0.0.1:' + upstream),
  )
  const child = spawn(resolve(executable), ['run', '--config', file, '--adapter', 'caddyfile'], {
    cwd: dir,
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'pipe'],
    env: {
      ...process.env,
      DOMAIN: origin,
      APPDATA: dir,
      LOCALAPPDATA: dir,
      HOME: dir,
      XDG_DATA_HOME: dir,
      XDG_CONFIG_HOME: dir,
    },
  })
  let diagnostics = ''
  child.stderr.on('data', (chunk) => {
    diagnostics += chunk
  })
  const closed = once(child, 'close')
  async function close() {
    if (child.exitCode === null) child.kill()
    await closed
  }
  // Trust only this isolated test client's local issuer. No system trust changes.
  const client = await request.newContext({ baseURL: origin, ignoreHTTPSErrors: true })
  try {
    for (let attempt = 0; attempt < 40 && child.exitCode === null; attempt++) {
      const response = await client.get('/api/health', { timeout: 1000 }).catch(() => null)
      if (response?.ok()) {
        assert.equal(response.headers()['strict-transport-security'], 'max-age=31536000')
        assert.equal(response.headers()['cache-control'], 'no-store')
        return { origin, close }
      }
      await sleep(200)
    }
    throw Error('TLS proxy failed startup: ' + diagnostics.slice(-1400))
  } catch (error) {
    await close()
    throw error
  } finally {
    await client.dispose()
  }
}
