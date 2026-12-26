const net = require('node:net')
const readline = require('node:readline')
const {setTimeout: sleep} = require('node:timers/promises')

function position(p) {
  const at = Date.parse(p.time)
  if (p.class!=='TPV' || !(p.mode>=2) || !Number.isFinite(at) ||
      !Number.isFinite(p.lat) || !Number.isFinite(p.lon) ||
      Math.abs(p.lat)>90 || Math.abs(p.lon)>180 ||
      Math.max(p.eph??0,p.epx??0,p.epy??0)>80) return
  const speed = Number.isFinite(p.speed) ? Math.round(p.speed*3.6) : null
  if (speed!==null && (speed<0 || speed>160)) return
  return {at,lat:p.lat,lng:p.lon,speed}
}

function receiver(onFix,port=2947) {
  let socket, retry, closed=false
  function connect(){
    socket=net.createConnection(port,'127.0.0.1')
    socket.on('connect',()=>socket.write('?WATCH={"enable":true,"json":true};\n'))
    socket.setTimeout(30000,()=>socket.destroy())
    socket.on('error',()=>console.error('GPS receiver unavailable'))
    socket.on('close',()=>{if(!closed) retry=setTimeout(connect,3000)})
    const lines=readline.createInterface({input:socket})
    lines.on('error',()=>socket.destroy())
    lines.on('line',line=>{
      try {
        const fix=position(JSON.parse(line))
        if(fix) onFix(fix)
      } catch { /* Ignore incomplete receiver reports. */ }
    })
  }
  connect()
  return ()=>{closed=true; clearTimeout(retry); socket.destroy()}
}

function transmitter(session,send){
  let latest, delivered=session.started-1
  return {
    accept(fix){
      if(fix.at>delivered && fix.at<=Date.now()+5000 && (!latest || fix.at>latest.at)) latest=fix
    },
    async flush(){
      const fix=latest
      if(!fix || Date.now()-fix.at>15000) {latest=null; return false}
      await send('location',{...fix,trip:session.trip})
      delivered=fix.at
      if(latest===fix) latest=null
      return true
    }
  }
}

async function main({env=process.env,request=fetch,listen=receiver,stop=new AbortController(),interval=5000}={}){
  const {BUS_URL,BUS_TOKEN,BUS_ID}=env
  const url=new URL(BUS_URL)
  if(url.protocol!=='https:' || !/^[a-f0-9]{64}$/.test(BUS_TOKEN||'') || !BUS_ID)
    throw Error('Invalid configuration')
  async function send(action,data={}){
    const res=await request(url.origin+'/api/gps/'+action,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+BUS_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify(data)
    })
    if(!res.ok) throw Object.assign(Error('GPS request failed'),{status:res.status})
    return res.status===204 ? null : res.json()
  }
  if(require.main===module) for(const signal of ['SIGTERM','SIGINT']) process.on(signal,()=>stop.abort())
  const wait=ms=>sleep(ms,null,{signal:stop.signal}).catch(()=>{})
  let session
  while(!stop.signal.aborted && !session){
    try {
      const info=await send('identify')
      if(info.bus!==BUS_ID) throw Object.assign(Error(),{status:401})
      if(!stop.signal.aborted) session=await send('start')
    } catch(e){
      if(e.status===401 || e.status===403) throw e
      console.error('Cannot open trip, retrying')
      await wait(5000)
    }
  }
  if(!session) return
  const tx=transmitter(session,send)
  const close=listen(tx.accept)
  let delay=interval
  try {
    while(!stop.signal.aborted){
      await wait(delay)
      if(stop.signal.aborted) break
      try {
        if(!await tx.flush()) console.error('Waiting for fresh GPS')
        delay=interval
      } catch(e){
        if([401,403,409].includes(e.status)) return
        delay=Math.min(10000,delay*2)
        console.error('GPS delivery failed, retrying latest position')
      }
    }
  } finally {close()}
  await send('end',{trip:session.trip})
}
if(require.main===module) main().catch(()=>{console.error('Check device configuration and trip status with office');process.exitCode=1})
module.exports={main,position,transmitter,receiver}
