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
    if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url)
  })
  page.on('dialog', (dialog) => dialog.accept())
  // Keep synthetic route coordinates local. Tile availability is a separate field check.
  if (!process.argv.includes('--mockups'))
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="100%" height="100%" fill="#e4ede8"/></svg>',
      }),
    )
  return page
}
async function check(page, name) {
  const url = new URL(page.url())
  assert.equal(url.origin, origin)
  assert.equal(
    await page.title(),
    url.pathname.startsWith('/admin') ? 'SRGEC | Transport office' : 'SRGEC BusTrack',
  )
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
  await page.getByRole('button', { name: 'Sign in' }).click()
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
  for (const [size, width, height] of [
    ['compact', 320, 568],
    ['mobile', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1366, 900],
  ]) {
    const demo = await pageFor(width, height)
    await demo.goto('/')
    await demo.getByText('Welcome back', { exact: true }).waitFor()
    await check(demo, size + '-login')
    await demo.getByText(/Explore student demo/).click()
    await demo.getByText(/Welcome back, Sai/).waitFor()
    await check(demo, size + '-home')
    await click(demo, 'Track Bus')
    await demo.locator('.leaflet-container').waitFor()
    if (process.argv.includes('--mockups')) await demo.waitForTimeout(1600)
    await check(demo, size + '-track')
    const picker = demo.getByRole('combobox', { name: 'Bus', exact: true })
    await picker.selectOption('B07')
    await demo.getByText('Route Vijayawada', { exact: true }).waitFor()
    await picker.selectOption('B09')
    await demo.getByText(/Live location unavailable/).waitFor()
    await picker.selectOption('B12')
    await demo.locator('.leaflet-container').waitFor()
    for (const path of ['route', 'pass', 'fees', 'complaints', 'profile', 'office']) {
      await demo.goto('/preview/' + path + '?role=' + (path === 'office' ? 'Admin' : 'Student'))
      await demo.locator('h1').waitFor()
      if (path === 'route') await demo.locator('summary').first().click()
      await check(demo, size + '-' + path)
    }
    await click(demo, 'Dark mode')
    await check(demo, size + '-dark')
    await demo.close()
  }
  if (process.argv.includes('--mockups')) {
    await browser.close()
    close()
    process.exit(0)
  }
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
  await form.getByLabel('Boarding stop').selectOption('Campus')
  await form.getByText('Use a college-issued password').click()
  await form.locator('[name=password]').fill(password)
  await click(admin, 'Save Student')
  const findStudent = admin.getByLabel('Find student')
  await findStudent.waitFor()
  assert.equal(await admin.getByText(/Test Student .*S1/).count(), 0)
  await findStudent.fill('missing-id')
  await admin.getByText('No students found.').waitFor()
  await findStudent.fill('  s1  ')
  await admin.getByText('Test Student · S1').waitFor()
  await admin.getByText('B12 · Campus · Remove').waitFor()
  await click(admin, 'Bulk Import')
  await admin.getByLabel('Choose CSV or Excel file').setInputFiles({
    name: 'students.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('id,name,password,route,stop\nS8,Test Eight,' + password + ',B12,Station'),
  })
  await click(admin, 'Import Valid Students (1)')
  await admin.getByText(/Upload successful. 1 student imported/).waitFor()
  await admin
    .getByLabel('Paste spreadsheet rows')
    .fill('Student ID\tStudent Name\tBoarding Stop\nS1\tExisting\tStation\nS9\tTest Nine\tMissing')
  await click(admin, 'Review pasted rows')
  await admin.getByText('Already registered').waitFor()
  await admin.getByText('Unknown route or stop').waitFor()
  await admin.getByText('Edit', { exact: true }).click()
  await admin.locator('.review-row').getByLabel('Boarding stop').selectOption('Station')
  await click(admin, 'Review changes')
  await click(admin, 'Import Valid Students (1)')
  await admin.getByText(/1 student imported. 1 skipped/).waitFor()
  const downloaded = admin.waitForEvent('download')
  await click(admin, 'Download Student Credentials')
  const { readSheet } =
    await import('../frontend/admin-dashboard/node_modules/read-excel-file/node/index.js')
  const credentials = await readSheet(await (await downloaded).path())
  assert.equal(credentials.length, 4)
  assert.equal(credentials[3][0], 'S9')
  const generated = await pageFor(390, 844)
  const checkLogin = await generated.request.post('/api/auth/login', {
    data: { id: 'S9', password: credentials[3][2] },
  })
  assert.equal(checkLogin.status(), 200)
  await generated.close()
  await click(admin, 'Import Another File')
  const { default: writeExcel } =
    await import('../frontend/admin-dashboard/node_modules/write-excel-file/node/index.js')
  const sheet = [
    ['Student ID', 'Student Name', 'Boarding Stop'],
    ['S10', 'Student Ten', 'station'],
    ['S11', 'Student Eleven', 'station'],
  ]
  await admin.getByLabel('Choose CSV or Excel file').setInputFiles({
    name: 'students.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await writeExcel(
      sheet.map((row) => row.map((value) => ({ value, type: String }))),
    ).toBuffer(),
  })
  await admin.getByText(/2 total/).waitFor()
  await admin.getByLabel('Select all eligible rows').check()
  await admin.getByText(/Assign one stop/).click()
  await admin.locator('details[open]').getByLabel('Boarding stop').selectOption('Campus')
  await click(admin, 'Apply to selected')
  await click(admin, 'Review changes')
  await click(admin, 'Import Valid Students (2)')
  await admin.getByText(/2 students imported/).waitFor()
  await click(admin, 'Clear session')
  await click(admin, 'Search Student')
  await findStudent.fill('eight')
  await admin.getByText(/Test Eight .*S8/).waitFor()
  assert.equal(await admin.getByText('Drivers', { exact: true }).count(), 0)
  await findStudent.clear()
  assert.equal(await admin.getByText(/Test Eight .*S8/).count(), 0)
  await click(admin, 'Audit')
  await admin
    .getByText(/import/i)
    .first()
    .waitFor()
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
  const roster = admin.locator('.roster .table-scroll')
  assert.ok(await roster.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await roster.scrollIntoViewIfNeeded()
  await check(admin, 'office-roster')
  assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await admin.setViewportSize({ width: 1366, height: 820 })
  await check(admin, 'office')
  async function gps(action, data) {
    const response = await admin.request.post('/api/gps/' + action, {
      headers: { Authorization: 'Bearer ' + token },
      data,
    })
    assert.ok(response.ok(), await response.text())
    return response
  }
  const { trip: deviceTrip } = await (await gps('start', {})).json()
  await gps('location', { trip: deviceTrip, at: Date.now(), lat: 16.36001, lng: 81.04, speed: null })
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
  await gps('location', { trip: deviceTrip, at: Date.now(), lat: 16.361, lng: 81.041, speed: null })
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
  await gps('end', { trip: deviceTrip })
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
  await click(admin, 'Search Student')
  await findStudent.fill('test')
  await admin
    .locator('.line')
    .filter({ hasText: 'Test Student' })
    .getByRole('button', { name: 'Select student' })
    .click()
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
