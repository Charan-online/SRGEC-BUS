import {boarding,seats} from '../../context/boarding'
import { useBus } from '../../hooks/useBus'
export default function AvailableBuses(){
  const {bus,buses,select,choices,now} = useBus()
  if (!bus) return <section className="panel"><h2>No bus available</h2>Contact the transport office to check your route and boarding stop.</section>
  return <section className="panel">
    {bus.stop && <p className="mb-3">Route {bus.routeId}. Seats are not reserved.</p>}
    {bus.stop && <div className="mb-4 space-y-2">
      <h2>To college</h2>
      {!choices.length && <p>No approaching pickup confirmed.</p>}
      {choices.map((b,i)=>{
        const stop=b.stops.find(s=>s.name===b.stop)
        return <button key={b.id} type="button" onClick={()=>select(b.id)} className="block rounded-xl bg-blue-50 p-3 w-full text-left text-blue-900">
          <strong>{i?'Alternative':'Recommended'} / {b.id}</strong> at {b.stop} / {stop.etaMinutes==null?stop.distanceKm+' km':stop.etaMinutes+' min'} / {seats(b,now)==null?'Seats unknown':seats(b,now)+' seats reported free'}
        </button>
      })}
      <p>Bus {bus.id} / {boarding(bus,now)} {bus.departure && '/ Daily '+bus.departure+' IST'}</p>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="font-semibold">Bus
        <select className="ml-3 max-w-52 rounded-xl border border-slate-300 p-2" value={bus.id} onChange={e=>select(e.target.value)}>
          {buses.map(b=><option key={b.id}>{b.id} / {b.stop?boarding(b,now):b.status}</option>)}
        </select>
      </label>
      <span className={bus.location?'text-emerald-700 font-bold':'text-slate-600'}>{bus.status}</span>
    </div>
    <p className="mt-4 text-xl font-semibold">{bus.stops[0].name} → {bus.stops.at(-1).name}</p>
    <p className="text-slate-600">Driver · {bus.driver} {bus.stop && ' • Your stop · '+bus.stop}</p>
    {bus.at && <p className="mt-3 text-sm">Last GPS update · {new Date(bus.at).toLocaleString('en-IN')}</p>}
    {bus.status==='Offline' && <p className="text-amber-800">Waiting for a fresh GPS reading.</p>}
    {bus.status==='Idle' && <p>No trip in progress.</p>}
  </section>
}
