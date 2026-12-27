const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { verifyBundles } = require('./readiness')

async function checkRelease(address) {
  const url = new URL(address)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  assert.ok(
    url.protocol === 'https:' || (local && url.protocol === 'http:'),
    'Supply an HTTPS site URL or a local test URL',
  )
  assert.ok(
    !url.username && !url.password && !url.search && !url.hash && url.pathname === '/',
    'Supply only the origin without credentials or a path',
  )
  verifyBundles()
  async function get(route) {
    const response = await fetch(url.origin + route, {
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    })
    assert.equal(response.status, 200, route + ' returned HTTP ' + response.status)
    return response
  }
  const health = await get('/api/health')
  assert.deepEqual(await health.json(), { ok: 1 })
  assert.match(health.headers.get('cache-control') || '', /no-store/)
  let count = 0
  for (const [app, prefix] of [
    ['student-app', '/'],
    ['admin-dashboard', '/admin/'],
  ]) {
    const dir = path.resolve(__dirname, '../frontend', app, 'dist')
    const routes =
      app === 'student-app'
        ? [
            '/',
            '/dashboard',
            '/tracking',
            '/tracker/',
            '/profile',
            '/route',
            '/notifications',
            '/settings',
          ]
        : [prefix]
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
    const scripts = html.match(/src="[^"]+\.js"/g)
    for (const route of routes) {
      const response = await get(route)
      assert.match(response.headers.get('content-type') || '', /text\/html/)
      const page = await response.text()
      assert.ok(
        scripts.every((script) => page.includes(script)),
        route + ' is serving a different release',
      )
      count++
    }
    for (const file of fs.readdirSync(path.join(dir, 'assets'))) {
      const route = prefix + 'assets/' + encodeURIComponent(file)
      const asset = await get(route)
      const type = asset.headers.get('content-type') || ''
      if (file.endsWith('.js')) assert.match(type, /javascript/)
      if (file.endsWith('.css')) assert.match(type, /text\/css/)
      assert.ok(
        fs.readFileSync(path.join(dir, 'assets', file)).equals(Buffer.from(await asset.arrayBuffer())),
        route + ' differs from this release',
      )
      count++
    }
  }
  return count
}
module.exports = { checkRelease }
if (require.main === module) {
  checkRelease(process.argv[2])
    .then((n) => console.log('Health check and ' + n + ' page and asset checks passed.'))
    .catch((error) => {
      console.error('Release check failed:', error.message, error.cause?.message || '')
      process.exitCode = 1
    })
}
