const service=require('./service')
﻿const {createHash, randomBytes} = require('node:crypto')
const {validId} = require('./db')
const digest = value => createHash('sha256').update(value).digest('hex')
const label = s => typeof s === 'string' && s.trim() && s.length <= 100
const point = p => Number.isFinite(p?.lat) && Math.abs(p.lat)<=90 &&
  Number.isFinite(p.lng) && Math.abs(p.lng)<=180
const reject = (res,error,status=400) => res.status(status).json({error})
const freshFor = 45000
const minutes = Number(process.env.TRIP_IDLE_MINUTES ?? 30)
if (!Number.isInteger(minutes) || minutes<5 || minutes>360) throw Error('TRIP_IDLE_MINUTES must be 5 to 360')
const inactiveMs = minutes*60000
function closeAbandoned(db,now) {
  return db.prepare(`UPDATE trips SET ended=? WHERE ended IS NULL AND
    COALESCE((SELECT MAX(at) FROM fixes WHERE trip=trips.id),started)<=?`).run(now,now-inactiveMs).changes
}

function setup(db) {
  // Keep the legacy column name for compatibility. It now stores a route ID.
  if(db.prepare("PRAGMA foreign_key_list(assignments)").all().some(k=>k.table==='buses')){
    db.exec(`BEGIN IMMEDIATE;
      ALTER TABLE assignments RENAME TO previous_enrollments;
      CREATE TABLE assignments(student TEXT REFERENCES users(id) ON DELETE CASCADE,
        bus TEXT NOT NULL,stop TEXT NOT NULL,PRIMARY KEY(student,bus));
      INSERT INTO assignments SELECT student,bus,stop FROM previous_enrollments;
      DROP TABLE previous_enrollments;
      COMMIT;`)
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS buses (
      id TEXT PRIMARY KEY, driver TEXT NOT NULL, capacity INTEGER NOT NULL,
      stops TEXT NOT NULL, device TEXT UNIQUE, enabled INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS assignments (
      student TEXT REFERENCES users(id) ON DELETE CASCADE,
      bus TEXT NOT NULL,
      stop TEXT NOT NULL, PRIMARY KEY(student,bus)
    );
    CREATE TABLE IF NOT EXISTS bus_routes(bus TEXT PRIMARY KEY REFERENCES buses(id) ON DELETE CASCADE,route TEXT NOT NULL);
    CREATE VIEW IF NOT EXISTS routed AS SELECT b.*,coalesce(r.route,b.id) AS routeId
      FROM buses b LEFT JOIN bus_routes r ON r.bus=b.id;
    CREATE VIEW IF NOT EXISTS eligible AS SELECT a.student,b.id AS bus,a.stop
      FROM routed b JOIN assignments a ON a.bus=b.routeId
      WHERE b.enabled=1 AND EXISTS(SELECT 1 FROM json_each(b.stops) j WHERE json_extract(j.value,'$.name')=a.stop);
    CREATE INDEX IF NOT EXISTS assigned_bus ON assignments(bus);
    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY, bus TEXT REFERENCES buses(id), started INTEGER NOT NULL,
      ended INTEGER, stops TEXT NOT NULL, reached INTEGER DEFAULT -1
    );
    CREATE UNIQUE INDEX IF NOT EXISTS active_trip ON trips(bus) WHERE ended IS NULL;
    CREATE INDEX IF NOT EXISTS trip_history ON trips(bus,id DESC);
    CREATE TABLE IF NOT EXISTS fixes (
      trip INTEGER REFERENCES trips(id), at INTEGER, lat REAL NOT NULL,
      lng REAL NOT NULL, speed REAL NOT NULL, PRIMARY KEY(trip,at)
    );
    CREATE INDEX IF NOT EXISTS fix_age ON fixes(at);
    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY, bus TEXT REFERENCES buses(id), message TEXT NOT NULL, at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS notice_bus ON notices(bus,id);
  `)
}

function distance(a,b) {
  const rad = Math.PI/180
  const h = Math.sin((a.lat-b.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lng-b.lng)*rad/2)**2
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)))
}

function estimate(db,row,bus){
  const sample = db.prepare('SELECT avg(speed) AS mean FROM fixes WHERE trip=? AND at>=? AND speed>=0')
    .get(row.trip,row.at-60000).mean
  const history = db.prepare('SELECT stops FROM trips WHERE bus=? AND ended IS NOT NULL ORDER BY id DESC LIMIT 12')
    .all(row.id).map(t=>JSON.parse(t.stops)).filter(route=>route.length===bus.stops.length &&
      route.every((p,i)=>p.name===bus.stops[i].name && p.lat===bus.stops[i].lat && p.lng===bus.stops[i].lng))
  let seconds = 0
  let index = row.reached
  let previous = bus.location
  let km = 0
  for (const stop of bus.stops.slice(row.reached+1)) {
    km += distance(previous,stop)
    stop.distanceKm = Number(km.toFixed(2))
    index++
    const durations = index ? history.map(r=>(r[index].observedAt-r[index-1].observedAt)/1000)
      .filter(t=>t>0 && t<=7200).sort((a,b)=>a-b) : []
    const leg = distance(previous,stop)
    const span = index && distance(bus.stops[index-1],stop)
    // Historical times capture bends and delays between confirmed stops.
    if (durations.length>=3 && span && leg<=span)
      seconds += durations[Math.floor(durations.length/2)]*leg/span
    else seconds += sample>=5 ? leg*3600/sample : Infinity
    stop.etaMinutes = Number.isFinite(seconds) ? Math.ceil(seconds/60) : null
    previous = stop
  }
  return bus.stops
}

function devices(app,db) {
  setup(db)
  service.setup(db)
  const latest = db.prepare('SELECT at,lat,lng,speed FROM fixes WHERE trip=? ORDER BY at DESC LIMIT 1')
  app.post('/api/gps/:action',(req,res)=>{
    const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
    const bus = token && (db.prepare('SELECT id,stops FROM buses WHERE device=? AND enabled=1').get(digest(token)) ||
      db.prepare('SELECT b.id,b.stops FROM drivers d JOIN buses b ON b.id=d.bus WHERE d.token=? AND d.expires>? AND b.enabled=1').get(digest(token),Date.now()))
    if (!bus) return reject(res,'Unknown or disabled device',401)
    const action = req.params.action
    if(action!=='identify') res.once('finish',()=>{
      if(res.statusCode<300) app.locals.live.changed(bus.id)
    })
    const now = Date.now()
    let trip = db.prepare('SELECT * FROM trips WHERE bus=? AND ended IS NULL').get(bus.id)
    if (trip && now-(latest.get(trip.id)?.at ?? trip.started)>=inactiveMs) {
      db.prepare('UPDATE trips SET ended=? WHERE id=?').run(now,trip.id)
      trip = null
    }
    if (action === 'identify') return res.json({bus:bus.id,trip:trip?.id ?? null})
    const plan=db.prepare('SELECT * FROM service WHERE bus=?').get(bus.id)
    if (action === 'start') {
      if(plan?.cancelled) return reject(res,'Service cancelled',409)
      if (trip) return res.json({trip:trip.id,started:trip.started})
      const result = db.prepare('INSERT INTO trips(bus,started,stops) VALUES(?,?,?)').run(bus.id,now,plan?.direction==='return'?JSON.stringify(JSON.parse(bus.stops).reverse()):bus.stops)
      return res.status(201).json({trip:result.lastInsertRowid,started:now})
    }
    if (!trip || req.body?.trip !== trip.id) return reject(res,'Trip is not active',409)
    if (action === 'end') {
      db.prepare('UPDATE trips SET ended=? WHERE id=?').run(now,trip.id)
      return res.sendStatus(204)
    }
    if (action !== 'location') return reject(res,'Unknown action',404)
    const {at,lat,lng,speed} = req.body
    if (!point(req.body) || (speed!==null && (!Number.isFinite(speed) || speed<0 || speed>160)) ||
        !Number.isSafeInteger(at) || at<trip.started || at>now+5000 || at<now-freshFor)
      return reject(res,'Invalid location, speed or timestamp')
    const last = latest.get(trip.id)
    if (last && at<=last.at) return reject(res,'Out of order location',409)
    if (last && at-last.at<1000) return reject(res,'Send at most one location per second',429)
    if (last && distance(last,req.body)>0.1+160*(at-last.at)/3600000)
      return reject(res,'Location jump exceeds speed limit')
    const stops = JSON.parse(trip.stops)
    let reached = trip.reached
    const next = reached+1
    // Only the next stop is eligible. Reject ambiguous overlapping geofences.
    const near = p => next<stops.length && distance(p,stops[next])<=0.08 &&
      stops.every((other,i)=>i===next || distance(p,other)>distance(p,stops[next])+0.015)
    if (last && at-last.at<=20000 && near(last) && near(req.body)) reached=next
    // Recover one missed stop only after a recorded signal gap and two distinct fixes.
    if(last && reached===trip.reached && next+1<stops.length && at-last.at<=20000){
      const prior=db.prepare('SELECT at FROM fixes WHERE trip=? AND at<? ORDER BY at DESC LIMIT 1').get(trip.id,last.at)
      const close=p=>distance(p,stops[next+1])<=0.08 && stops.every((other,i)=>i===next+1 || distance(p,other)>0.12)
      if(prior && last.at-prior.at>=45000 && close(last) && close(req.body)) reached=next+1
    }
    db.exec('BEGIN IMMEDIATE')
    try {
      db.prepare('INSERT INTO fixes VALUES (?,?,?,?,?)').run(trip.id,at,lat,lng,speed ?? -1)
      if (reached!==trip.reached) {
        stops[reached].observedAt = last.at
        db.prepare('UPDATE trips SET reached=?,stops=? WHERE id=?').run(reached,JSON.stringify(stops),trip.id)
      }
      db.exec('COMMIT')
    } catch(error) {
      db.exec('ROLLBACK')
      throw error
    }
    res.sendStatus(204)
    if(plan?.direction==='return'||db.prepare('SELECT 1 FROM loads JOIN buses ON buses.id=? WHERE trip=? AND updated>? AND passengers>=capacity').get(bus.id,trip.id,now-300000)) return
    app.locals.notify(bus.id,trip.id,()=>estimate(db,{id:bus.id,trip:trip.id,at,reached},{location:{lat,lng},stops}),at)
  })
}

function fleet(app,db) {
  service.manage(app,db)
  app.get('/api/fleet',(req,res)=>{
    const now = Date.now()
    const admin = req.user.role === 'admin'
    const buses = db.prepare(`
      SELECT coalesce(s.direction,'college') AS direction, s.departure,s.cancelled,l.updated AS countedAt,l.passengers,b.id,b.routeId,b.driver,b.capacity,COALESCE(t.stops,b.stops) AS stops,b.enabled,b.device IS NOT NULL AS paired,
        a.stop,t.id AS trip,t.started,t.reached,f.at,f.lat,f.lng,NULLIF(f.speed,-1) AS speed
      FROM routed b LEFT JOIN eligible a ON a.bus=b.id AND a.student=?
      LEFT JOIN trips t ON t.bus=b.id AND t.ended IS NULL
      LEFT JOIN service s ON s.bus=b.id LEFT JOIN loads l ON l.trip=t.id
      LEFT JOIN fixes f ON f.trip=t.id AND f.at=(SELECT MAX(at) FROM fixes WHERE trip=t.id)
      WHERE ? OR (a.student IS NOT NULL AND b.enabled=1) ORDER BY b.id
    `).all(req.user.id,Number(admin)).map(row=>{
      const {lat,lng,speed,...bus} = row
      bus.stops = JSON.parse(row.stops)
      bus.status = !row.enabled ? 'Disabled' : row.cancelled ? 'Cancelled' : !row.trip ? 'Idle' :
        !row.at || now-row.at>=freshFor ? 'Offline' : 'Live'
      if (bus.status==='Live') {
        bus.location = {lat,lng,speed}
        bus.remainingMs = Math.min(freshFor,row.at+freshFor-now)
        estimate(db,row,bus)
      }
      return bus
    })
    const notices = db.prepare(`SELECT * FROM notices WHERE ? OR bus IS NULL OR bus IN
      (SELECT bus FROM eligible WHERE student=?) ORDER BY id DESC LIMIT 50`).all(Number(admin),req.user.id)
    res.json({buses,notices,now,viewer:req.user.id,role:req.user.role})
  })
  app.post('/api/admin/skip',(req,res)=>{
    const {trip,index} = req.body || {}
    if(!Number.isSafeInteger(trip) || !Number.isInteger(index) || index<0)
      return reject(res,'Invalid stop')
    const result = db.prepare('UPDATE trips SET reached=? WHERE id=? AND ended IS NULL AND reached=? AND json_array_length(stops)>?')
      .run(index,trip,index-1,index)
    if(!result.changes) return reject(res,'Trip progress changed. Refresh Fleet.',409)
    res.sendStatus(204)
  })
  app.post('/api/admin/buses',(req,res)=>{
    const {id,driver,capacity,stops,enabled=true} = req.body || {}
    const old=db.prepare('SELECT routeId FROM routed WHERE id=?').get(id)?.routeId
    const plan=db.prepare('SELECT * FROM service WHERE bus=?').get(id)
    const {direction=plan?.direction??'college',departure=plan?.departure??''}=req.body
    if(!['college','return'].includes(direction)||typeof departure!=='string'||(departure&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(departure)))
      return reject(res,'Check direction and departure')
    const routeId=req.body?.routeId || old || id
    if (!validId(routeId) || !validId(id) || !label(driver) || !Number.isInteger(capacity) || capacity<1 || capacity>200 ||
        typeof enabled!=='boolean' || !Array.isArray(stops) || stops.length<2 || stops.length>100 ||
        stops.some(s=>!point(s)||!label(s.name)) || new Set(stops.map(s=>s.name.trim())).size!==stops.length)
      return reject(res,'Enter a bus ID, driver, capacity and at least two distinct named stops with coordinates')
    if (db.prepare('SELECT id FROM trips WHERE bus=? AND ended IS NULL').get(id))
      return reject(res,'End the active trip before editing this bus',409)
    const assigned = db.prepare('SELECT DISTINCT stop FROM assignments WHERE bus=?').all(old??id)
    const route = stops.map(({name,lat,lng})=>({name:name.trim(),lat,lng}))
    const alternatives=db.prepare('SELECT stops FROM routed WHERE routeId=? AND id<>?').all(old??id,id)
      .flatMap(b=>JSON.parse(b.stops))
    if (old && assigned.some(a=>![...alternatives,...(old===routeId?route:[])].some(s=>s.name===a.stop)))
      return reject(res,'Update affected student assignments first',409)
    service.change(db,req,res,()=>{
    db.prepare(`INSERT INTO buses(id,driver,capacity,stops,enabled) VALUES(?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET driver=excluded.driver,capacity=excluded.capacity,
      stops=excluded.stops,enabled=excluded.enabled`).run(id,driver.trim(),capacity,JSON.stringify(route),Number(enabled))
    db.prepare("INSERT OR REPLACE INTO bus_routes VALUES(?,?)").run(id,routeId)
    db.prepare('INSERT INTO service(bus,direction,departure) VALUES(?,?,?) ON CONFLICT(bus) DO UPDATE SET direction=excluded.direction,departure=excluded.departure').run(id,direction,departure)
    })
  })
  app.post('/api/admin/device',(req,res)=>{
    const {id,revoke=false} = req.body || {}
    if (!validId(id) || typeof revoke!=='boolean') return reject(res,'Invalid device request')
    const token = revoke ? null : randomBytes(32).toString('hex')
    if (!db.prepare('UPDATE buses SET device=? WHERE id=?').run(token && digest(token),id).changes)
      return reject(res,'Unknown bus',404)
    db.prepare('UPDATE trips SET ended=? WHERE bus=? AND ended IS NULL').run(Date.now(),id)
    res.json({token})
  })
  app.post('/api/admin/assign',(req,res)=>{
    const {student,bus,stop} = req.body || {}
    if (!validId(student) || !validId(bus)) return reject(res,'Invalid IDs')
    const key = student.toUpperCase()
    if (stop===null) {
      db.prepare('DELETE FROM assignments WHERE student=? AND bus=?').run(key,bus)
      return res.sendStatus(204)
    }
    const row = db.prepare('SELECT stops FROM routed WHERE routeId=? AND enabled=1').all(bus).flatMap(b=>JSON.parse(b.stops))
    if (!row.some(s=>s.name===stop) ||
        !db.prepare("SELECT id FROM users WHERE id=? AND role='student' AND NOT EXISTS (SELECT 1 FROM suspended WHERE student=id)").get(key))
      return reject(res,'Check student, bus and stop')
    db.prepare('INSERT OR REPLACE INTO assignments VALUES (?,?,?)').run(key,bus,stop)
    res.sendStatus(204)
  })
  app.post('/api/admin/notices',(req,res)=>{
    const {bus=null,message} = req.body || {}
    if (typeof message!=='string' || !message.trim() || message.length>500 ||
        (bus!==null && (!validId(bus)||!db.prepare('SELECT id FROM buses WHERE id=?').get(bus))))
      return reject(res,'Check message and bus')
    db.prepare('INSERT INTO notices(bus,message,at) VALUES(?,?,?)').run(bus,message.trim(),Date.now())
    app.locals.notify(bus)
    res.sendStatus(204)
  })
}
module.exports = {devices,fleet,closeAbandoned}

