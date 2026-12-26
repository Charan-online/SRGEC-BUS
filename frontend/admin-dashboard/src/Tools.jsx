import {useState,useEffect,useRef} from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Papa from 'papaparse'

export function RouteMap({rows,setRows}){
  const host=useRef(null)
  const map=useRef(null)
  const [index,select]=useState(0)
  const active=Math.min(index,rows.length-1)
  useEffect(()=>{
    const layer=L.map(host.current,{zoomAnimation:false}).setView([16.45,80.99],11)
    map.current=layer
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors'}).addTo(layer)
    return ()=>{layer.remove()}
  },[])
  useEffect(()=>{
    const layer=map.current
    const group=L.layerGroup().addTo(layer)
    const points=[]
    rows.forEach(({lat,lng},i)=>{
      if(lat==null||lng==null||lat===''||lng==='') return
      const point=[+lat,+lng]
      points.push(point)
      L.circleMarker(point,{radius:9,color:i===active?'#b45309':'#164caa',fillOpacity:1})
        .bindTooltip(String(i+1),{permanent:true,direction:'top'}).addTo(group)
    })
    L.polyline(points,{interactive:false}).addTo(group)
    if(points.length && !layer.hasRoute){layer.fitBounds(points,{animate:false,maxZoom:15,padding:[25,25]});layer.hasRoute=true}
    function place({latlng}){
      setRows(old=>old.map((r,i)=>i===active?{...r,lat:latlng.lat.toFixed(6),lng:latlng.lng.toFixed(6)}:r))
    }
    layer.on('click',place)
    return ()=>{layer.off('click',place);group.remove()}
  },[rows,active,setRows])
  return <><label>Click the map to place
    <select value={active} onChange={e=>select(+e.target.value)}>{rows.map((r,i)=><option key={i} value={i}>Stop {i+1} {r.name}</option>)}</select>
  </label><div ref={host} style={{height:300,isolation:'isolate'}}/></>
}

export function Import({save}){
  const [rows,set]=useState([])
  const [error,warn]=useState('')
  return <section><h2>Import students</h2>
    <p>CSV header: id,name,password,route,stop. Leave both route and stop blank if unknown. Use 12+ character passwords. Maximum 50 rows.</p>
    <input type="file" accept=".csv" aria-label="Student CSV" onChange={e=>{
      const file=e.target.files[0]
      set([]);warn('')
      if(!file)return
      if(file.size>30000)return warn('Split this file into smaller batches.')
      Papa.parse(file,{header:true,skipEmptyLines:'greedy',complete:({data,errors,meta})=>{
        if(errors.length||!['id,name,password','id,name,password,route,stop'].includes(meta.fields.join(','))||!data.length||data.length>50)
          return warn('Check CSV headers, columns and row count.')
        set(data)
      }})
    }}/>
    <p role="alert">{error}</p>
    {!!rows.length && <><p>{rows.map(r=>r.id).join(', ')}</p>
      <button type="button" onClick={async()=>{if(await save('import',{rows}))set([])}}>Import {rows.length} students</button></>}
  </section>
}

export function Drivers({records,buses,save}){
  return <section><h2>Driver accounts</h2><p>Sign in at /tracker/ while parked. Access lasts 12 hours.</p>
    <form onSubmit={async e=>{
      e.preventDefault()
      const form=e.currentTarget
      if(await save('drivers',Object.fromEntries(new FormData(form))))form.reset()
    }}>
      <div className="fields"><label>Driver ID<input name="id" required/></label>
        <label>Driver name<input name="name" required/></label>
        <label>Bus<select name="bus" required>{buses.map(b=><option key={b.id}>{b.id}</option>)}</select></label>
        <label>Password<input name="password" type="password" minLength={12} autoComplete="new-password" required/></label></div>
      <button className="primary">Create driver</button>
    </form>
    {records.drivers.map(d=><div className="line" key={d.id}>{d.name} ({d.id}) / {d.bus}
      <button onClick={()=>confirm('Revoke access and remove '+d.id+'?') && save('drivers',{id:d.id,remove:true})}>Remove driver</button></div>)}
  </section>
}

export function Report({api,buses}){
  const [rows,set]=useState([])
  const [status,message]=useState('')
  async function run(e){
    e.preventDefault()
    const {bus,start,end}=Object.fromEntries(new FormData(e.target))
    const params=new URLSearchParams({bus})
    if(start)params.set('from',new Date(start+'T00:00:00').getTime())
    if(end)params.set('to',new Date(end+'T23:59:59.999').getTime()+1)
    set([]);message('Loading...')
    try{
      const trips=await api('admin/report?'+params)
      set(trips.map(t=>({trip:t.id,bus:t.bus,start:new Date(t.started).toISOString(),end:t.ended?new Date(t.ended).toISOString():'Active',minutes:t.ended?Math.round((t.ended-t.started)/60000):'',observed:t.observed,total:t.total})))
      message(trips.length+' trips found')
    }catch(err){message(err.message)}
  }
  return <section><h2>Trip report</h2>
    <form onSubmit={run}><div className="fields">
      <label>Bus<select name="bus"><option value="">All buses</option>{buses.map(b=><option key={b.id}>{b.id}</option>)}</select></label>
      <label>From<input type="date" name="start"/></label><label>Through<input type="date" name="end"/></label>
    </div><button>Run report</button></form>
    <p>{status}</p>
    {!!rows.length && <a download="trips.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(Papa.unparse(rows,{escapeFormulae:true}))}>Download CSV (UTC)</a>}
    {rows.map(r=><p key={r.trip}>{r.bus} / #{r.trip} / {new Date(r.start).toLocaleString()} / {r.end==='Active'?'Active':r.minutes+' min'} / {r.observed} of {r.total} stops confirmed</p>)}
  </section>
}
