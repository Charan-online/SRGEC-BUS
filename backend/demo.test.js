const test = require('node:test')
const assert = require('node:assert/strict')
const { startDemo } = require('./demo')

test('isolated demo serves live pickups and scoped office records', async (t) => {
  const { url, password, close } = await startDemo()
  t.after(close)
  async function login(id) {
    const response = await fetch(url + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password }),
    })
    assert.equal(response.status, 200)
    return { headers: { cookie: response.headers.get('set-cookie').split(';')[0] } }
  }
  const student = await login('STUDENT')
  const office = await login('OFFICE')
  const fleet = await (await fetch(url + '/api/fleet', student)).json()
  assert.equal(fleet.buses[0].status, 'Live')
  assert.equal(fleet.buses[0].stop, 'Library')
  const path = url + '/api/admin/records?view='
  assert.equal((await fetch(path + 'fleet', student)).status, 403)
  assert.equal((await fetch(path + 'invalid', office)).status, 400)
  assert.equal((await fetch(url + '/tracker/')).status, 404)
  assert.equal((await fetch(path + 'drivers', office)).status, 400)
  for (const endpoint of ['/api/driver/login', '/api/admin/drivers']) {
    assert.equal(
      (
        await fetch(url + endpoint, {
          ...office,
          method: 'POST',
          headers: { ...office.headers, 'Content-Type': 'application/json' },
          body: '{}',
        })
      ).status,
      404,
    )
  }
  for (const view of ['audit', 'trips', 'students', 'fleet']) {
    const result = await (await fetch(path + view, office)).json()
    if (view === 'fleet') assert.deepEqual(result, { studentCount: 1 })
    else if (view === 'students')
      assert.deepEqual(Object.keys(result).sort(), ['assignments', 'students', 'suspended'])
    else assert.deepEqual(Object.keys(result), [view])
  }
  const trips = await (await fetch(url + '/api/admin/report', office)).json()
  assert.equal(trips.length, 2)
  assert.equal(trips.find((t) => t.ended).observed, 2)
})
