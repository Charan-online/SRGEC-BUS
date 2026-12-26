import {startRelease} from './packaged.mjs'
import {localProxy} from './proxy.mjs'
import {chromium} from 'playwright'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync} from 'node:fs'
import {openDatabase,createUser} from '../backend/db.js'
import {createApp} from '../backend/app.js'

const password = randomBytes(18).toString('hex')
const tls = !!process.env.CADDY_BIN
const packaged = process.argv.includes('--packaged')
async function startLocal(){
  const db = openDatabase(':memory:')
  await createUser(db,{id:'office',name:'Test Office',password,role:'admin'})
  const server = createApp(db,tls).listen(0,'127.0.0.1')
  await once(server,'listening')
  return {port:server.address().port,db,close(){
    server.closeAllConnections()
    server.close()
    db.close()
  }}
}
const {db,port,close} = packaged ? await startRelease(password) : await startLocal()
let origin = 'http://127.0.0.1:'+port
const output = mkdtempSync(join(tmpdir(),'srgec-browser-'))
let proxy
const errors = []
let browser
async function pageFor(width,height) {
  const context = await browser.newContext({viewport:{width,height},baseURL:origin,ignoreHTTPSErrors:tls})
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  page.on('dialog',dialog=>dialog.accept())
  // Keep synthetic route coordinates local. Tile availability is a separate field check.
  await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({
    contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="100%" height="100%" fill="#e4ede8"/></svg>'
  }))
  return page
}
async function check(page,name) {
  await page.locator('img:not(.leaflet-tile)').evaluateAll(elements=>Promise.all(elements.map(img=>img.decode())))
  await page.screenshot({path:join(output,name+'.png'),animations:'disabled'})
  assert.equal(await page.locator('vite-error-overlay').count(),0)
  assert.ok(await page.locator('#root').innerText())
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,name+' horizontal overflow')
  console.log(name,'OK')
}
async function login(page,id,secret=password){
  await page.goto('/tracking')
  await page.getByLabel('Account ID').fill(id)
  await page.getByLabel('Password',{exact:true}).fill(secret)
  await page.getByRole('button',{name:'Login'}).click()
}
const click = (page,name)=>page.getByRole('button',{name,exact:true}).click()
try {
  if(tls){
    proxy = await localProxy(process.env.CADDY_BIN,port,output)
    origin = proxy.origin
  }
  console.log(origin,output)
  browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || (process.platform==='win32'?'chrome':undefined)})
  const admin = await pageFor(1366,820)
  await login(admin,'office')
  await admin.getByText('Fleet overview').waitFor()
  const session = (await admin.context().cookies()).find(c=>c.name==='sid')
  assert.equal(session.secure,tls || packaged)
  assert.ok(session.httpOnly)
  assert.equal(session.sameSite,'Strict')
  await click(admin,'Add bus')
  for(const [key,value] of Object.entries({id:'B12',driver:'Test Driver',capacity:'45',name0:'Station',name1:'Campus',lat0:'16.36',lng0:'81.04',lat1:'16.37',lng1:'81.05'}))
    await admin.locator('[name='+key+']').fill(value)
  await click(admin,'Save bus')
  await click(admin,'Pair GPS')
  const token = (await admin.locator('code').innerText()).split(' · ')[1]
  assert.equal(token.length,64)
  await click(admin,'Hide')
  await click(admin,'Students')
  const form = admin.locator('form').first()
  await form.locator('[name=id]').fill('S1')
  await form.locator('[name=name]').fill('Test Student')
  await form.locator('[name=password]').fill(password)
  await click(admin,'Create account')
  await admin.getByText('Test Student · S1').waitFor()
  await admin.locator('[name=student]').fill('S1')
  await admin.locator('[name=bus]').selectOption('B12')
  await admin.locator('[name=stop]').selectOption('Campus')
  await click(admin,'Save assignment')
  await admin.getByText('B12 · Campus · Remove').waitFor()
  await click(admin,'Alerts')
  await admin.locator('textarea').fill('Board near the library')
  await click(admin,'Publish')
  await admin.locator('article,section').getByText('Board near the library').waitFor()
  await click(admin,'Fleet')
  await check(admin,'office')
  const tracker = await pageFor(390,844)
  await tracker.context().grantPermissions([],{origin})
  await tracker.context().setGeolocation({latitude:16.36,longitude:81.04,accuracy:5})
  await tracker.goto('/tracker/')
  await tracker.getByLabel('Device token').fill(token)
  await click(tracker,'Verify bus')
  await tracker.getByText('Bus B12',{exact:true}).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trips').get().n,0)
  await click(tracker,'Start sharing')
  await tracker.getByText(/Location permission denied/).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trips').get().n,0)
  await tracker.context().grantPermissions(['geolocation'],{origin})
  await click(tracker,'Start sharing')
  await tracker.getByText(/Waiting for a new GPS reading/).waitFor()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM fixes').get().n,0)
  await tracker.route('**/api/gps/location',route=>route.abort(),{times:1})
  await tracker.context().setGeolocation({latitude:16.36001,longitude:81.04,accuracy:5})
  await tracker.getByText(/GPS update failed/).waitFor()
  await tracker.getByText('Location delivered').waitFor().catch(async err=>{console.log(await tracker.locator('main').innerText());throw err})
  assert.deepEqual(errors,['Failed to load resource: net::ERR_FAILED'])
  errors.pop() // only the deliberately aborted GPS request
  await check(tracker,'tracker')
  await admin.route('**/api/fleet',async route=>{
    const response=await route.fetch()
    const data=await response.json()
    const bus=data.buses.find(b=>b.id==='B12')
    Object.assign(bus,{status:'Offline',location:null,at:data.now-46000})
    await route.fulfill({response,json:data})
  })
  await admin.getByText(/GPS signal lost for B12/).waitFor()
  await admin.unroute('**/api/fleet')
  await admin.getByText(/GPS signal lost for B12/).waitFor({state:'hidden'})
  const student = await pageFor(375,812)
  await login(student,'s1')
  await student.getByText(/Welcome back, Test Student/).waitFor()
  await student.locator('.leaflet-container').waitFor()
  await check(student,'mobile')
  await click(student,'Track Bus')
  await student.getByText('Bus tracking',{exact:true}).waitFor()
  await student.locator('.leaflet-container').waitFor()
  await student.locator('.leaflet-overlay-pane path').nth(3).waitFor({state:'attached'})
  await student.locator('.leaflet-container').evaluate(el=>el.scrollIntoView({block:'center'}))
  await student.getByLabel('Follow bus').uncheck()
  await check(student,'tracking')
  await student.getByLabel('Follow bus').check()
  await student.reload()
  await student.getByText('Bus tracking',{exact:true}).waitFor()
  await click(tracker,'Stop sharing and end trip')
  await tracker.getByText('Trip ended.').waitFor()
  await student.getByText('No trip in progress.').waitFor()
  assert.equal(await student.locator('.leaflet-container').count(),0)
  await student.getByRole('button',{name:/Alerts/}).click()
  await student.getByText('Board near the library').waitFor()
  await student.getByRole('button',{name:/Profile/}).click()
  const other = await student.context().newPage()
  await other.goto('/profile')
  await other.getByText('Test Student',{exact:true}).waitFor()
  await student.getByText('Change password',{exact:true}).click()
  const nextPassword = randomBytes(20).toString('hex')
  await student.getByLabel('Current password').fill(password)
  await student.getByLabel('New password',{exact:true}).fill(nextPassword)
  await student.getByLabel('Confirm new password').fill(nextPassword)
  await click(student,'Save password and sign out')
  await other.getByLabel('Account ID').waitFor({timeout:4000})
  assert.equal(await other.getByText('Test Student',{exact:true}).count(),0)
  await other.close()
  await student.getByLabel('Account ID').waitFor()
  await check(student,'signed-out')
  await login(student,'S1',nextPassword)
  await click(student,'Profile')
  await click(student,'Log out')
  await student.getByLabel('Account ID').waitFor()
  await click(admin,'Students')
  await click(admin,'Suspend access')
  await admin.getByText('Restore access',{exact:true}).waitFor()
  await click(admin,'Restore access')
  await admin.getByText('Suspend access',{exact:true}).waitFor()
  await student.goto('/admin/')
  await student.getByLabel('Account ID').waitFor()
  await click(admin,'Sign out')
  await admin.getByLabel('Account ID').waitFor()
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await proxy?.close()
  await close()
}
