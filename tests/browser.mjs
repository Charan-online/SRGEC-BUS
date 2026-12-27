import { startRelease } from './packaged.mjs'
import { localProxy } from './proxy.mjs'
import { chromium } from 'playwright'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { openDatabase, createUser } from '../backend/db.js'
import { createApp } from '../backend/app.js'

const password = randomBytes(18).toString('hex')
const tls = !!process.env.CADDY_BIN
const packaged = process.argv.includes('--packaged')
async function startLocal() {
  const db = openDatabase(':memory:')
  await createUser(db, { id: 'office', name: 'Test Office', password, role: 'admin' })
  const app = createApp(db, tls)
  const server = app.listen(0, '127.0.0.1')
  app.locals.live.attach(server)
  await once(server, 'listening')
  return {
    port: server.address().port,
    db,
    close() {
      app.locals.live.close()
      server.closeAllConnections()
      server.close()
      db.close()
    },
  }
}
const { db, port, close } = packaged ? await startRelease(password) : await startLocal()
let origin = 'http://127.0.0.1:' + port
const output = mkdtempSync(join(tmpdir(), 'srgec-browser-'))
let proxy
const errors = []
let browser
async function pageFor(width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    baseURL: origin,
    ignoreHTTPSErrors: tls,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('dialog', (dialog) => dialog.accept())
  // Keep synthetic route coordinates local. Tile availability is a separate field check.
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="100%" height="100%" fill="#e4ede8"/></svg>',
    }),
  )
  return page
}
async function check(page, name) {
  await page
    .locator('img:not(.leaflet-tile)')
    .evaluateAll((elements) => Promise.all(elements.map((img) => img.decode())))
  await page.screenshot({ path: join(output, name + '.png'), animations: 'disabled' })
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  assert.ok(await page.locator('#root').innerText())
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
    false,
    name + ' horizontal overflow',
  )
  console.log(name, 'OK')
}
async function login(page, id, secret = password) {
  await page.goto('/tracking')
  await page.getByLabel('Account ID').fill(id)
  await page.getByLabel('Password', { exact: true }).fill(secret)
  await page.getByRole('button', { name: 'Login' }).click()
}
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
try {
  if (tls) {
    proxy = await localProxy(process.env.CADDY_BIN, port, output)
    origin = proxy.origin
  }
  console.log(origin, output)
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'chrome' : undefined),
  })
  const admin = await pageFor(1366, 820)
  await login(admin, 'office')
  await admin.getByText('Fleet overview').waitFor()
  const session = (await admin.context().cookies()).find((c) => c.name === 'sid')
  assert.equal(session.secure, tls || packaged)
  assert.ok(session.httpOnly)
  assert.equal(session.sameSite, 'Strict')
  await click(admin, 'Operations')
  await admin.getByText('Service health').waitFor()
  await admin.getByText('Arrival accuracy').waitFor()
  await check(admin, 'operations')
  await click(admin, 'Add bus')
  await admin.locator('.leaflet-container').click({ position: { x: 120, y: 100 } })
  assert.ok(await admin.locator('[name=lat0]').inputValue())
  for (const [key, value] of Object.entries({
    id: 'B12',
    driver: 'Test Driver',
    capacity: '45',
    name0: 'Station',
    name1: 'Campus',
    lat0: '16.36',
    lng0: '81.04',
    lat1: '16.37',
    lng1: '81.05',
  }))
    await admin.locator('[name=' + key + ']').fill(value)
  await click(admin, 'Save bus')
  await click(admin, 'Pair GPS')
  const token = (await admin.locator('code').innerText()).split(' · ')[1]
  assert.equal(token.length, 64)
  await click(admin, 'Hide')
  await click(admin, 'Students')
  const form = admin.locator('form').first()
  await form.locator('[name=id]').fill('S1')
  await form.locator('[name=name]').fill('Test Student')
  await form.locator('[name=password]').fill(password)
  await click(admin, 'Create account')
  await admin.getByText('Test Student · S1').waitFor()
  await admin.locator('[name=student]').fill('S1')
  await admin.locator('[name=bus]').selectOption('B12')
  await admin.locator('[name=stop]').selectOption('Campus')
  await click(admin, 'Save assignment')
  await admin.getByText('B12 · Campus · Remove').waitFor()
  await admin.getByLabel('Student CSV').setInputFiles({
    name: 'students.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('id,name,password,route,stop\nS8,Test Eight,' + password + ',B12,Station'),
  })
  await click(admin, 'Import 1 students')
  await admin.getByText(/Test Eight .*S8/).waitFor()
  await click(admin, 'Drivers')
  await admin.getByLabel('Driver ID').fill('D12')
  await admin.getByLabel('Driver name').fill('Test Driver')
  await admin.locator('[name=password]').fill(password)
  await click(admin, 'Create driver')
  await admin.getByText(/Test Driver .*D12/).waitFor()
  const driver = await pageFor(390, 844)
  await driver.goto('/tracker/')
  await driver.getByLabel('Driver ID').fill('D12')
  await driver.locator('[name=password]').fill(password)
  await click(driver, 'Driver sign in')
  await driver.getByText('Bus B12', { exact: true }).waitFor()
  await driver.close()
  await click(admin, 'Audit')
  await admin.getByText(/drivers .*D12/).waitFor()
  await click(admin, 'Alerts')
  await admin.locator('textarea').fill('Board near the library')
  await click(admin, 'Publish')
  await admin.locator('article,section').getByText('Board near the library').waitFor()
  await click(admin, 'Fleet')
  await admin.getByLabel('Search fleet').fill('station')
  await admin.getByText('1 of 1 buses shown').waitFor()
  await admin.getByLabel('Service status').selectOption('Live')
  await admin.getByText('0 of 1 buses shown').waitFor()
  await click(admin, 'Clear filters')
  await admin.getByText('1 of 1 buses shown').waitFor()
  await admin.setViewportSize({ width: 360, height: 800 })
  await check(admin, 'office-mobile')
  assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await admin.setViewportSize({ width: 1366, height: 820 })
  await check(admin, 'office')
  const tracker = await pageFor(390, 844)
  await tracker.context().grantPermissions([], { origin })
  await tracker.context().setGeolocation({ latitude: 16.36, longitude: 81.04, accuracy: 5 })
  await tracker.goto('/tracker/')
  await tracker.getByLabel('Device token').fill(token)
  await click(tracker, 'Verify bus')
  await tracker.getByText('Bus B12', { exact: true }).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trips').get().n, 0)
  await click(tracker, 'Start sharing')
  await tracker.getByText(/Location permission denied/).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trips').get().n, 0)
  await tracker.context().grantPermissions(['geolocation'], { origin })
  await click(tracker, 'Start sharing')
  await tracker.getByText(/Waiting for a new GPS reading/).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM fixes').get().n, 0)
  await tracker.route('**/api/gps/location', (route) => route.abort(), { times: 1 })
  await tracker.context().setGeolocation({ latitude: 16.36001, longitude: 81.04, accuracy: 5 })
  await tracker.getByText(/GPS update failed/).waitFor()
  await tracker
    .getByText('Location delivered')
    .waitFor()
    .catch(async (err) => {
      console.log(await tracker.locator('main').innerText())
      throw err
    })
  assert.deepEqual(errors, ['Failed to load resource: net::ERR_FAILED'])
  errors.pop() // only the deliberately aborted GPS request
  await check(tracker, 'tracker')
  await admin.route('**/api/fleet', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    const bus = data.buses.find((b) => b.id === 'B12')
    Object.assign(bus, { status: 'Offline', location: null, at: data.now - 46000 })
    await route.fulfill({ response, json: data })
  })
  await admin.getByText(/GPS signal lost for B12/).waitFor()
  await admin.unroute('**/api/fleet')
  await admin.getByText(/GPS signal lost for B12/).waitFor({ state: 'hidden' })
  const student = await pageFor(375, 812)
  let liveSocket
  student.on('websocket', (socket) => {
    if (socket.url().endsWith('/api/live')) {
      liveSocket = { socket, signals: [] }
      const { signals } = liveSocket
      socket.on('framereceived', (frame) => signals.push(frame.payload))
    }
  })
  await login(student, 's1')
  await student.getByText(/Welcome back, Test Student/).waitFor()
  const primary = student.getByRole('navigation', { name: 'Primary' })
  assert.equal(await primary.locator('[aria-current=page]').innerText(), 'Home')
  await check(student, 'dashboard')
  await student.getByText('Skip navigation').focus()
  await student.keyboard.press('Enter')
  await student.waitForFunction(() => document.activeElement.id === 'content')
  assert.ok(await student.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await student.locator('.leaflet-container').waitFor()
  await check(student, 'mobile')
  const fleet = await student.evaluate(() => fetch('/api/fleet').then((r) => r.json()))
  const trip = fleet.buses.find((b) => b.id === 'B12').trip
  await student.route('**/api/fleet', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    data.buses.unshift({ ...data.buses[0], id: 'B01', trip: trip + 1 })
    await route.fulfill({ response, json: data })
  })
  await student.evaluate(() => localStorage.setItem('srgec.bus.S1', 'B01'))
  await student.goto('/tracking?bus=B12&trip=' + trip)
  await student.getByText(/Green marker.*B12/).waitFor()
  for (const link of ['bus=B12&trip=0', 'bus=OTHER&trip=' + trip]) {
    await student.goto('/tracking?' + link)
    await student.getByText('Trip unavailable').waitFor()
    assert.equal(await student.locator('.leaflet-container').count(), 0)
  }
  await student.getByText('View available buses').click()
  await student.getByText(/Green marker.*B01/).waitFor()
  await student.unroute('**/api/fleet')
  liveSocket = undefined
  await student.goto('/dashboard')
  await click(student, 'Track Bus')
  await student.getByText('Bus tracking', { exact: true }).waitFor()
  await student.locator('.leaflet-container').waitFor()
  await student.locator('.leaflet-overlay-pane path').nth(3).waitFor({ state: 'attached' })
  await student.locator('.leaflet-container').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await student.getByLabel('Follow bus').uncheck()
  await check(student, 'tracking')
  const marker = student.locator('.leaflet-overlay-pane path[fill="#047857"]')
  const before = await marker.getAttribute('d')
  await tracker.context().setGeolocation({ latitude: 16.361, longitude: 81.041, accuracy: 5 })
  await student.waitForFunction(
    (start) =>
      document.querySelector('.leaflet-overlay-pane path[fill="#047857"]')?.getAttribute('d') !== start,
    before,
  )
  const middle = await marker.getAttribute('d')
  await student.waitForFunction(
    (mid) =>
      document.querySelector('.leaflet-overlay-pane path[fill="#047857"]')?.getAttribute('d') !== mid,
    middle,
  )
  // The initial HTTP refresh can animate the marker before the next GPS frame arrives.
  if (!liveSocket?.signals.includes('fleet')) {
    const socket = liveSocket?.socket ?? (await student.waitForEvent('websocket'))
    await socket.waitForEvent('framereceived', (frame) => frame.payload === 'fleet')
  }
  assert.ok(
    liveSocket.signals.includes('sync') && liveSocket.signals.includes('fleet'),
    'expected authenticated GPS updates',
  )
  console.log('WebSocket and marker interpolation OK')
  await student.getByLabel('Follow bus').check()
  await student.reload()
  await student.getByText('Bus tracking', { exact: true }).waitFor()
  await click(tracker, 'Stop sharing and end trip')
  await tracker.getByText('Trip ended.').waitFor()
  await click(admin, 'Trips')
  await click(admin, 'Run report')
  await admin.getByText('Download CSV (UTC)').waitFor()
  await admin.getByText('GPS coverage for ended trips').waitFor()
  await admin.locator('.trip-review summary').first().click()
  await admin.locator('.trip-review li').first().waitFor()
  const stopFile = admin.waitForEvent('download')
  await click(admin, 'Download stops (UTC)')
  const download = await stopFile
  assert.equal(download.suggestedFilename(), 'stops.csv')
  assert.equal(await download.failure(), null)
  await student.getByText('No trip in progress.').waitFor()
  assert.equal(await student.locator('.leaflet-container').count(), 0)
  await student.getByRole('button', { name: /Alerts/ }).click()
  await student.getByText('Board near the library').waitFor()
  await student.goto('/settings')
  await student.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  const install = await chromium.launchPersistentContext('', {
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'chrome' : undefined),
    ignoreHTTPSErrors: tls,
  })
  try {
    const tab = await install.newPage()
    await tab.goto(origin)
    await tab.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    const cdp = await install.newCDPSession(tab)
    const manifest = await cdp.send('Page.getAppManifest')
    assert.deepEqual(manifest.errors, [])
    assert.equal(JSON.parse(manifest.data).display, 'standalone')
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, [])
    console.log('installability OK')
  } finally {
    await install.close()
  }
  await click(student, 'Save routes offline')
  await student.getByText('View saved routes').waitFor()
  await student.context().setOffline(true)
  await student.goto('/route')
  await student.getByText('Saved routes', { exact: true }).waitFor()
  await student.getByText('Station', { exact: true }).waitFor()
  await student.getByText('Campus', { exact: true }).waitFor()
  assert.equal(await student.getByText('Test Driver').count(), 0)
  await student.context().setOffline(false)
  await student.goto('/profile')
  const other = await student.context().newPage()
  await other.goto('/profile')
  await other.getByText('Test Student', { exact: true }).waitFor()
  await student.getByText('Change password', { exact: true }).click()
  const nextPassword = randomBytes(20).toString('hex')
  await student.getByLabel('Current password').fill(password)
  await student.getByLabel('New password', { exact: true }).fill(nextPassword)
  await student.getByLabel('Confirm new password').fill(nextPassword)
  await click(student, 'Save password and sign out')
  await other.getByLabel('Account ID').waitFor({ timeout: 4000 })
  assert.equal(await other.getByText('Test Student', { exact: true }).count(), 0)
  await other.close()
  await student.getByLabel('Account ID').waitFor()
  assert.equal(await student.evaluate(() => localStorage.getItem('srgec.routes')), null)
  await check(student, 'signed-out')
  await login(student, 'S1', nextPassword)
  await click(primary, 'Profile')
  await click(student, 'Log out')
  await student.getByLabel('Account ID').waitFor()
  await click(admin, 'Students')
  await click(admin.locator('.line').filter({ hasText: 'Test Student' }), 'Suspend access')
  await admin.getByText('Restore access', { exact: true }).waitFor()
  await click(admin, 'Restore access')
  await admin
    .locator('.line')
    .filter({ hasText: 'Test Student' })
    .getByText('Suspend access', { exact: true })
    .waitFor()
  await student.goto('/admin/')
  await student.getByLabel('Account ID').waitFor()
  await click(admin, 'Sign out')
  await admin.getByLabel('Account ID').waitFor()
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await proxy?.close()
  await close()
}
