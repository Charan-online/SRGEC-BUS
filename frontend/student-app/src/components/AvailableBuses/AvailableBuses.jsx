import { Route, UserRound, MapPin } from 'lucide-react'
import { boarding, seats } from '../../context/boarding'
import { useBus } from '../../hooks/useBus'
export default function AvailableBuses() {
  const { bus, buses, select, choices, now } = useBus()
  if (!bus)
    return (
      <section className="panel">
        <h2>No bus available</h2>Contact the transport office to check your route and boarding stop.
      </section>
    )
  return (
    <section className="panel">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-blue-800">Route {bus.routeId || bus.id}</h2>
        <span
          className={
            bus.location
              ? 'rounded-lg bg-emerald-100 px-3 py-1 font-bold text-emerald-900'
              : 'rounded-lg bg-slate-100 px-3 py-1 font-semibold text-slate-700'
          }
        >
          {bus.status}
        </span>
      </div>
      {bus.stop && (
        <div className="mb-4 space-y-2">
          <h3 className="font-semibold">College-bound pickups</h3>
          {!choices.length && <p>No approaching pickup confirmed.</p>}
          {choices.map((b, i) => {
            const stop = b.stops.find((s) => s.name === b.stop)
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => select(b.id)}
                className="block rounded-xl bg-blue-50 p-3 w-full text-left text-blue-900"
              >
                <strong>
                  {i ? 'Alternative' : 'Recommended'} / {b.id}
                </strong>{' '}
                at {b.stop} /{' '}
                {stop.etaMinutes == null ? stop.distanceKm + ' km' : stop.etaMinutes + ' min'} /{' '}
                {seats(b, now) == null ? 'Seats unknown' : seats(b, now) + ' seats reported free'}
              </button>
            )
          })}
          <p className="text-sm text-slate-600">Seats are not reserved.</p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex flex-wrap items-center justify-between gap-2 w-full font-semibold">
          Bus
          <select
            className="min-w-0 max-w-full rounded-lg border border-slate-400 p-2.5"
            value={bus.id}
            onChange={(e) => select(e.target.value)}
          >
            {buses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.id} / {b.stop ? boarding(b, now) : b.status}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-3 font-semibold text-blue-800">
        {bus.direction === 'return' ? 'From college' : 'To college'}{' '}
        {bus.departure && ' / Daily ' + bus.departure + ' IST'}
      </p>
      <dl className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
        {[
          [Route, 'Route', bus.stops[0].name + ' \u2192 ' + bus.stops.at(-1).name],
          [UserRound, 'Driver', bus.driver],
          [MapPin, 'Your stop', bus.stop],
        ].map(
          ([Icon, label, value]) =>
            value && (
              <div key={label} className="flex flex-wrap gap-2 py-2">
                <dt className="flex items-center gap-2 text-slate-600">
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </dt>
                <dd className="ml-auto font-semibold">{value}</dd>
              </div>
            ),
        )}
      </dl>
      {bus.at && (
        <p className="mt-3 text-sm">Last GPS update · {new Date(bus.at).toLocaleString('en-IN')}</p>
      )}
      {bus.status === 'Offline' && <p className="text-amber-800">Waiting for a fresh GPS reading.</p>}
      {bus.status === 'Idle' && <p>No trip in progress.</p>}
    </section>
  )
}
