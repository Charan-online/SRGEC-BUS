const {validId,createUser} = require('./db')
const bcrypt = require('bcrypt')

function office(app,db) {
  app.get('/api/admin/records',(req,res)=>{
    const students = db.prepare("SELECT id,name FROM users WHERE role='student' ORDER BY id").all()
    const assignments = db.prepare('SELECT student,bus,stop FROM assignments ORDER BY student,bus').all()
    const trips = db.prepare('SELECT id,bus,started,ended,stops FROM trips ORDER BY id DESC LIMIT 100').all()
      .map(({stops,...trip})=>({...trip,observed:JSON.parse(stops).filter(stop=>stop.observedAt).length}))
    const suspended = db.prepare('SELECT student FROM suspended').all().map(row=>row.student)
    const drivers=db.prepare('SELECT id,name,bus FROM drivers ORDER BY id').all()
    const audit=db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 200').all()
    res.json({students,assignments,trips,suspended,drivers,audit})
  })

  app.post('/api/admin/students',async (req,res)=>{
    const {id,name,password} = req.body || {}
    if (!validId(id) || typeof password!=='string' || password.trim().length<12 ||
        Buffer.byteLength(password)>72 || typeof name!=='string' || !name.trim() || name.length>100)
      return res.status(400).json({error:'Check student ID, name and password (12 characters minimum, 72 bytes maximum).'})
    try {
      await createUser(db,{id,name,password,role:'student'})
    } catch(error) {
      if (error.errcode===1555 || error.errcode===2067)
        return res.status(409).json({error:'That account ID already exists.'})
      throw error
    }
    res.sendStatus(204)
  })

  app.post('/api/admin/reset',async (req,res)=>{
    const {id,password} = req.body || {}
    if (!validId(id) || typeof password!=='string' || password.trim().length<12 || Buffer.byteLength(password)>72)
      return res.status(400).json({error:'Check student ID and password length.'})
    const hash = await bcrypt.hash(password,12)
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = db.prepare("UPDATE users SET password=? WHERE id=? AND role='student'").run(hash,id.toUpperCase())
      if (!result.changes) {
        db.exec('ROLLBACK')
        return res.status(404).json({error:'Student account not found.'})
      }
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(id.toUpperCase())
      db.exec('COMMIT')
    } catch(error) {
      db.exec('ROLLBACK')
      throw error
    }
    res.sendStatus(204)
  })

  app.post('/api/admin/end',(req,res)=>{
    const {trip} = req.body || {}
    if (!Number.isSafeInteger(trip) || !db.prepare('UPDATE trips SET ended=? WHERE id=? AND ended IS NULL').run(Date.now(),trip).changes)
      return res.status(409).json({error:'Trip no longer active.'})
    res.sendStatus(204)
  })
}
module.exports = office
