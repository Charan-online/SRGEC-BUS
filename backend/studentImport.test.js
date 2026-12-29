const test = require('node:test')
const assert = require('node:assert/strict')
const { DatabaseSync } = require('node:sqlite')
const { studentImport, review } = require('./studentImport')
const bcrypt = require('bcrypt')

function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,password TEXT,role TEXT);
 CREATE TABLE assignments(student TEXT,bus TEXT,stop TEXT);
 CREATE TABLE routed(routeId TEXT,enabled INTEGER,stops TEXT);
 INSERT INTO routed VALUES ('A',1,'[{"name":"Main Road"},{"name":"Library"}]'),('B',1,'[{"name":"Library"}]'),('C',0,'[{"name":"Main Road"}]');
 INSERT INTO users VALUES('EXISTING','Existing','hash','student');`)
  return db
}
test('preview resolves only unique enabled stops and reports issues without writing or exposing passwords', (t) => {
  const db = fixture(t)
  const rows = review(
    db,
    [' main  ROAD ', 'Library', 'Library', 'Unknown', 'Main Road', 'Main Road', ''].map((stop, i) => ({
      id: ['s1', 's2', 's3', 's4', 'S1', 'existing', 'S5'][i],
      stop,
      name: 'Test',
      route: i === 2 ? 'b' : '',
      password: 'Sample-long-password',
    })),
    true,
  )
  assert.equal(rows[0].route, 'A')
  assert.equal(rows[0].stop, 'Main Road')
  assert.match(rows[1].error, /matching route/)
  assert.equal(rows[2].route, 'B')
  assert.match(rows[3].error, /Unknown/)
  assert.ok(rows[4].skipped && rows[5].skipped && rows[6].error)
  assert.ok(rows.every((row) => !('password' in row)))
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 1)
})

test('spreadsheet sizes use bounded batches and preserve confirmed records across retries', async (t) => {
  const db = fixture(t)
  const { readStudents, batches, prepare } =
    await import('../frontend/admin-dashboard/src/studentFiles.js')
  let submit
  studentImport(
    {
      post: (_, handler) => {
        submit = handler
      },
    },
    db,
  )
  // Exercise the full transaction path without spending minutes hashing synthetic accounts.
  t.mock.method(bcrypt, 'hash', async () => 'test hash')
  const post = async (rows) => {
    let status = 200
    const res = {
      status(code) {
        status = code
        return this
      },
      json() {},
      sendStatus(code) {
        status = code
      },
    }
    await submit({ path: '/api/admin/import', body: { rows } }, res)
    return status
  }
  for (const count of [50, 100, 500, 1000]) {
    const text =
      'Student ID,Student Name,Boarding Stop\n' +
      Array.from({ length: count }, (_, i) => 'S' + i + ',Example,Main Road').join('\n')
    const rows = (await readStudents(text)).map(prepare)
    const groups = batches(rows)
    assert.equal(groups.length, count / 50)
    for (const group of groups) {
      assert.ok(Buffer.byteLength(JSON.stringify({ rows: group })) <= 32768)
      assert.equal(await post(group), 204)
      if (group === groups[0]) assert.equal(await post(group), 400)
    }
    assert.equal(db.prepare('SELECT count(*) n FROM assignments').get().n, count)
    db.exec("DELETE FROM assignments; DELETE FROM users WHERE id!='EXISTING'")
  }
  const wide = Array.from({ length: 50 }, () => ({
    name: '界'.repeat(100),
    stop: '界'.repeat(100),
    extra: 'X'.repeat(80),
  }))
  assert.ok(batches(wide).length > 1)
  assert.equal(
    await post([
      prepare({ id: 'A', name: 'Amy', stop: 'Main Road' }),
      prepare({ id: 'B', name: 'Bob', stop: 'Missing' }),
    ]),
    400,
  )
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 1)
})
