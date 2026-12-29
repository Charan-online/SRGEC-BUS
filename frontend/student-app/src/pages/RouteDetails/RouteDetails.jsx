import { useState } from 'react'
import { useBus } from '../../hooks/useBus'
import { seats } from '../../context/boarding'
import { Status } from '../../Kit'
import { useNavigate } from 'react-router-dom'
export default function RouteDetails() {
  const { buses, select, now } = useBus(),
    [search, set] = useState(''),
    go = useNavigate()
  const list = buses.filter((b) =>
    [b.id, b.routeId, ...b.stops.map((s) => s.name)]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )
  return (
    <>
      <h1>Routes & timings</h1>
      <input
        className="field"
        aria-label="Search routes"
        type="search"
        placeholder="Search by route, bus or stop"
        value={search}
        onChange={(e) => set(e.target.value)}
      />
      {!list.length && <p className="panel">No matching routes available.</p>}
      {list.map((b) => (
        <details className="panel" key={b.id}>
          <summary>
            {b.id} · {b.stops[0].name} → {b.stops.at(-1).name} <Status label={b.label || b.status} />
          </summary>
          <p>
            Route {b.routeId} ·{' '}
            {seats(b, now) == null ? 'Seat count unavailable' : seats(b, now) + ' seats available'} ·{' '}
            {b.departure || 'Departure unavailable'}
          </p>
          <div className="times">
            <strong>Stop</strong>
            <strong>Pickup</strong>
            <strong>Drop</strong>
          </div>
          {b.stops.map((s) => (
            <div className="times" key={s.name}>
              <span>{s.name}</span>
              <span>{s.am || (b.direction !== 'return' && s === b.stops[0] && b.departure) || '—'}</span>
              <span>{s.pm || (b.direction === 'return' && s === b.stops[0] && b.departure) || '—'}</span>
            </div>
          ))}
          <button
            className="cta"
            onClick={() => {
              select(b.id)
              go('/tracking')
            }}
          >
            Open tracking
          </button>
        </details>
      ))}
    </>
  )
}
