import {Drivers,Import,Report,RouteMap} from './Tools'
import {useEffect,useState} from 'react'
import './App.css'

const when = value => new Date(value).toLocaleString('en-IN')
async function api(path,body,signal) {
  const response = await fetch('/api/'+path,{
    signal:signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(path==='admin/import'?120000:12000),
    ...(body && {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  })
  if ([401,403].includes(response.status)) {
    window.location.replace('/')
    throw Error('Sign in as an administrator.')
  }
  if(response.status===204) return null
  const data = await response.json()
  if(response.status===409 && data.loss && confirm(data.error))
    return api(path,{...body,confirmLoss:data.loss},signal)
  if(!response.ok) throw Error(data.error || 'Unable to complete request')
  return data
}

function BusEditor({bus,save,buses}){
  const [rows,setRows] = useState(bus?.stops || [{},{}])
  function submit(e){
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const id = form.get('id')
    if (!bus && buses.some(b=>b.id===id)) return alert('Select the existing bus to edit it.')
    const stops = rows.map((_,i)=>({
      name:form.get('name'+i),lat:Number(form.get('lat'+i)),lng:Number(form.get('lng'+i))
    }))
    save('buses',{id,direction:form.get('direction'),departure:form.get('departure'),routeId:form.get('routeId').trim() || id,driver:form.get('driver'),capacity:Number(form.get('capacity')),enabled:form.has('enabled'),stops})
  }
  return <form onSubmit={submit}>
    <h2>{bus?'Edit '+bus.id:'Add a bus'}</h2>
    <div className="fields">
      <label>Bus ID<input name="id" required readOnly={!!bus} defaultValue={bus?.id} maxLength={64}/></label>
      <label>Route ID (shared by buses on this route)<input name="routeId" maxLength={64} placeholder="Defaults to bus ID" defaultValue={bus?.routeId}/></label>
      <label>Direction<select name="direction" defaultValue={bus?.direction||'college'}><option value="college">To college</option><option value="return">From college</option></select></label>
      <label>Daily departure (IST)<input type="time" name="departure" defaultValue={bus?.departure||''}/></label>
      <label>Driver<input name="driver" required defaultValue={bus?.driver} maxLength={100}/></label>
      <label>Capacity<input type="number" min="1" max="200" required name="capacity" defaultValue={bus?.capacity}/></label>
    </div>
    <label className="check"><input type="checkbox" name="enabled" defaultChecked={bus?!!bus.enabled:true}/> In service</label>
    <h3>Stops toward college (reversed on return)</h3>
    <RouteMap rows={rows} setRows={setRows}/>
    {rows.map((row,i)=><div className="fields" key={i}>
      <label>Stop {i+1}<input required name={'name'+i} value={row.name??''} onChange={e=>setRows(rows.map((r,k)=>k===i?{...r,name:e.target.value}:r))} maxLength={100}/></label>
      {['lat','lng'].map((axis,j)=><label key={axis}>{j?'Longitude':'Latitude'}
        <input required type="number" step="any" min={j?-180:-90} max={j?180:90} name={axis+i} value={row[axis]??''} onChange={e=>setRows(rows.map((r,k)=>k===i?{...r,[axis]:e.target.value}:r))}/>
      </label>)}
    </div>)}
    <div className="actions">
      <button type="button" disabled={rows.length>=100} onClick={()=>setRows([...rows,{}])}>Add stop</button>
      <button type="button" disabled={rows.length<=2} onClick={()=>setRows(rows.slice(0,-1))}>Remove last stop</button>
      <button className="primary">Save bus</button>
    </div>
  </form>
}

function Students({records,buses,save}){
  const [selected,setSelected] = useState('')
  const [search,setSearch] = useState('')
  const routes=new Map()
  for(const b of buses.filter(b=>b.enabled)){
    if(!routes.has(b.routeId)) routes.set(b.routeId,new Set())
    for(const stop of b.stops) routes.get(b.routeId).add(stop.name)
  }
  const submit = path=>async e=>{
    e.preventDefault()
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if(path==='reset' && !confirm('Reset password and sign out '+values.id+'?')) return
    if(await save(path,values)) {
      form.reset()
      if(path==='assign') setSelected('')
    }
  }
  return <>
    <form onSubmit={submit('students')}>
      <h2>Register student</h2>
      <div className="fields">
        <label>Student ID<input name="id" required maxLength={64}/></label>
        <label>Full name<input name="name" required maxLength={100}/></label>
        <label>Password<input type="password" name="password" autoComplete="new-password" required minLength={12}/></label>
      </div>
      <button className="primary">Create account</button>
    </form>
    <form onSubmit={submit('assign')}>
      <h2>Choose a route and boarding stop</h2>
      <div className="fields">
        <label>Student ID<input list="students" name="student" required/></label>
        <datalist id="students">{records.students.filter(s=>!records.suspended.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</datalist>
        <label>Route<select name="bus" required value={selected} onChange={e=>setSelected(e.target.value)}>
          <option value="">Choose route</option>{Array.from(routes.keys(),id=><option key={id}>{id}</option>)}
        </select></label>
        <label>Boarding stop<select name="stop" required key={selected}><option value="">Choose stop</option>
          {Array.from(routes.get(selected) || [],name=><option key={name}>{name}</option>)}</select></label>
      </div>
      <button className="primary">Save assignment</button>
    </form>
    <section>
      <h2>Student directory</h2>
      <input type="search" aria-label="Find student" placeholder="Search by name or ID" value={search} onChange={e=>setSearch(e.target.value)}/>
      {records.students.filter(s=>(s.id+' '+s.name).toLowerCase().includes(search.toLowerCase())).map(s=>
        <div className="line" key={s.id}><strong>{s.name} · {s.id}</strong>
          {records.suspended.includes(s.id)
            ? <button onClick={()=>confirm('Restore access for '+s.id+' using their current password?') && save('suspend',{id:s.id,suspend:false})}>Restore access</button>
            : <button onClick={()=>confirm('Suspend '+s.id+', sign out all sessions and remove all route access?') && save('suspend',{id:s.id,suspend:true})}>Suspend access</button>}
          {records.assignments.filter(a=>a.student===s.id).map(a=><button key={a.bus}
            onClick={()=>confirm('Remove '+s.id+' from '+a.bus+'?') && save('assign',{...a,stop:null})}>
            {a.bus} · {a.stop} · Remove</button>)}
        </div>)}
    </section>
    <form onSubmit={submit('reset')}>
      <h2>Reset student password</h2>
      <div className="fields"><label>Student ID<input required name="id" list="students"/></label>
        <label>New password<input type="password" required minLength={12} name="password" autoComplete="new-password"/></label></div>
      <button>Reset password</button>
    </form>
  </>
}

export default function App(){
  const [data,setData] = useState(null)
  const [failure,setFailure] = useState(false)
  const [tab,setTab] = useState('Fleet')
  const [edit,setEdit] = useState(null)
  const [message,setMessage] = useState('')
  const [token,setToken] = useState('')
  const [busy,setBusy] = useState(false)
  const [revision,setRevision] = useState(0)
  const view=['Students','Drivers','Trips','Audit'].includes(tab)?tab.toLowerCase():'fleet'
  useEffect(()=>{
    function check(event){
      if (event.persisted || event.key==='srgec.session') location.replace('/')
    }
    window.addEventListener('storage',check)
    window.addEventListener('pageshow',check)
    const control = new AbortController()
    let timer,expiry,verified=false
    async function load(){
      try {
        if(!verified){
          const session = await api('auth/session',null,control.signal)
          if(control.signal.aborted) return
          if(session?.role!=='admin') return location.replace('/')
          verified=true
        }
        const start = Date.now()
        const [fleet,records] = await Promise.all(['fleet','admin/records?view='+view].map(p=>api(p,null,control.signal)))
        if(control.signal.aborted) return
        if(fleet.role!=='admin') return location.replace('/')
        clearTimeout(expiry)
        function update(){
          const elapsed = Date.now()-start
          let next = Infinity
          const buses = fleet.buses.map(b=>{
            if(!b.location) return b
            if(b.remainingMs<=elapsed) return {...b,status:'Offline',location:null}
            next = Math.min(next,b.remainingMs-elapsed)
            return b
          })
          setData({...fleet,buses,records,view})
          if(Number.isFinite(next)) expiry = setTimeout(update,next)
        }
        update()
        setFailure(false)
      } catch {
        if(control.signal.aborted) return
        setFailure(true)
      }
      timer = setTimeout(load,5000)
    }
    load()
    return ()=>{
      control.abort()
      clearTimeout(timer)
      clearTimeout(expiry)
      window.removeEventListener('storage',check)
      window.removeEventListener('pageshow',check)
    }
  },[revision,view])
  function open(name,bus=null){
    setTab(name); setEdit(bus); setMessage(''); setToken('')
  }
  async function save(path,body){
    if(busy) return false
    setBusy(true); setMessage(''); setToken('')
    try {
      const result = await api('admin/'+path,body)
      if(path==='buses') open('Fleet')
      if(result?.token) setToken(body.id+' · '+result.token)
      setMessage('Changes saved.')
      setRevision(n=>n+1)
      return true
    } catch(error) {
      setMessage(error.message+' Check the current records before retrying.')
      return false
    } finally {setBusy(false)}
  }
  const {buses=[],records,notices=[]} = data?.view===view ? data : {}
  return <>
    <header><div className="bar"><strong>SRGEC <span>Transport office</span></strong>
      <a href="/dashboard">Tracking map</a>
      <button onClick={async()=>{try {await api('auth/logout',{})
        try {localStorage.setItem('srgec.session',crypto.randomUUID())} catch { /* Other tabs poll */ }
        location.replace('/')} catch {setMessage('Could not sign out. Retry.')}}}>Sign out</button>
    </div></header>
    <main>
      <nav>{['Fleet','Add bus','Students','Alerts','Trips','Drivers','Audit'].map(name=>
        <button key={name} aria-pressed={tab===name} onClick={()=>open(name)}>{name}</button>)}</nav>
      {message && <p role="status">{message}</p>}
      {token && <section><h2>Device token · Save securely now</h2><p>Open /tracker/ on the vehicle phone and enter the token after the bus ID.</p><code>{token}</code> <button onClick={()=>setToken('')}>Hide</button></section>}
      {failure && <p role="alert">Connection lost. Live data unavailable. Retrying…</p>}
      {!failure && buses.some(b=>b.status==='Offline' && data.now-(b.at??b.started)>=45000) &&
        <p role="alert">GPS signal lost for {buses.filter(b=>b.status==='Offline' && data.now-(b.at??b.started)>=45000).map(b=>b.id).join(', ')}. Contact the driver or end the trip in Fleet.</p>}
      {!data && !failure && <p>Checking office access…</p>}
      {data && data.view!==view && !failure && <p role="status">Loading records?</p>}
      {data?.view===view && <fieldset disabled={busy || failure}>
        {tab==='Fleet' && <>
          <h1>Fleet overview</h1>
          <div className="metrics">{[['Buses',buses.length],['Live',buses.filter(b=>b.location).length],['Offline',buses.filter(b=>b.status==='Offline').length],['Students',records.studentCount]].map(([label,n])=>
            <div key={label}>{label}<strong>{failure?'—':n}</strong></div>)}</div>
          {!buses.length && <section>Use Add bus to register your first route.</section>}
          {buses.map(b=><section key={b.id}>
            <div className="line"><h2>{b.id}</h2><strong>{failure?'Unknown':b.status}</strong></div>
            <p>{b.stops.map(s=>s.name).join(' → ')}</p>
            <p>{b.direction==='return'?'From college':'To college'} / {b.departure?b.departure+' IST':'Time unset'}</p>
            <button onClick={()=>confirm(b.cancelled?'Restore service?':'Cancel service until restored, end any active trip and notify students?') && save('cancel',{id:b.id,trip:b.trip,cancelled:!b.cancelled})}>{b.cancelled?'Restore service':'Cancel service'}</button>
            {!!b.trip && <form key={b.trip} onSubmit={e=>{
              e.preventDefault()
              save('load',{trip:b.trip,passengers:Number(new FormData(e.target).get('count'))})
            }}><label>Passengers on board<input type="number" name="count" min="0" max="999" required/></label>
            <button>Update count</button> {b.countedAt && b.passengers+' reported at '+when(b.countedAt)}</form>}
            <p>{b.driver} · Route {b.routeId} / Capacity {b.capacity}</p>
            {!failure && b.location && <p>{b.location.speed==null?'Speed unavailable':b.location.speed+' km/h'} · {b.location.lat}, {b.location.lng} · {when(b.at)}</p>}
            <div className="actions">
              <button disabled={!!b.trip} onClick={()=>open('Add bus',b)}>Edit route</button>
              {!!b.trip && b.stops[b.reached+1] && <button onClick={()=>{
                const index=b.reached+1
                if(confirm('Has '+b.id+' passed '+b.stops[index].name+'? This marks the stop unconfirmed and advances tracking.'))
                  save('skip',{trip:b.trip,index})
              }}>Mark {b.stops[b.reached+1].name} unconfirmed</button>}
              {b.trip && <button onClick={()=>confirm('End trip for '+b.id+'?') && save('end',{trip:b.trip})}>End trip</button>}
              <button onClick={()=> (!b.paired || confirm('Replace token and end any active trip for '+b.id+'?')) && save('device',{id:b.id})}>{b.paired?'Rotate token':'Pair GPS'}</button>
              {!!b.paired && <button onClick={()=>confirm('Disconnect GPS and end any active trip for '+b.id+'?') && save('device',{id:b.id,revoke:true})}>Revoke GPS</button>}
            </div>
          </section>)}
        </>}
        {tab==='Add bus' && <BusEditor bus={edit} key={edit?.id || ''} buses={buses} save={save}/>}
        {tab==='Students' && <Students buses={buses} records={records} save={save}/>}
        {tab==='Students' && <Import save={save}/>}
        {tab==='Drivers' && <Drivers records={records} buses={buses} save={save}/>}
        {tab==='Trips' && <Report api={api} buses={buses}/>}
        {tab==='Audit' && <section><h2>Latest 200 admin actions</h2>{records.audit.map(a=><p key={a.id}>{when(a.at)} / {a.actor} / {a.action} / {a.target} / HTTP {a.status}</p>)}</section>}
        {tab==='Alerts' && <>
          <form onSubmit={async e=>{
            e.preventDefault()
            const form = e.currentTarget
            const fields = new FormData(form)
            const bus = fields.get('bus') || null
            if(confirm('Publish to '+(bus || 'all students')+'?') && await save('notices',{bus,message:fields.get('message')})) form.reset()
          }}>
            <h2>Publish an alert</h2>
            <label>Audience<select name="bus"><option value="">All students</option>{buses.map(b=><option key={b.id}>{b.id}</option>)}</select></label>
            <label>Message<textarea name="message" maxLength={500} required rows={4}/></label>
            <button className="primary">Publish</button>
          </form>
          {notices.map(n=><section key={n.id}><strong>{n.bus || 'All students'} · {when(n.at)}</strong><p>{n.message}</p></section>)}
        </>}
        {tab==='Trips' && <section><h2>Last 100 trips</h2>
          {!records.trips.length && <p>No trips recorded.</p>}
          {records.trips.map(t=><div className="line" key={t.id}><strong>{t.bus} · #{t.id}</strong>
            <span>{when(t.started)} — {t.ended?when(t.ended):'In progress'}</span><span>{t.observed} GPS arrivals</span></div>)}
        </section>}
      </fieldset>}
    </main>
  </>
}
