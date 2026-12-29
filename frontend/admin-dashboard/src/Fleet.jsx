import { BusFront, Radio, WifiOff, Users } from 'lucide-react'
import { useState } from 'react'

const when = (value) => new Date(value).toLocaleString('en-IN')

export default function Fleet({ buses, studentCount, failure, open, save }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const term = query.trim().toLowerCase()
  const visible = buses.filter((bus) => {
    if (status && !failure && bus.status !== status) return false
    const fields = [bus.id, bus.routeId, bus.driver, ...bus.stops.map((stop) => stop.name)]
    return fields.some((field) => String(field).toLowerCase().includes(term))
  })

  return (
    <>
      <h1>Fleet overview</h1>
      <div className="metrics">
        {[
          ['Buses', buses.length, BusFront],
          ['Live', buses.filter((b) => b.location).length, Radio],
          ['Offline', buses.filter((b) => b.status === 'Offline').length, WifiOff],
          ['Students', studentCount, Users],
        ].map(([label, n, Icon]) => (
          <div key={label}>
            <Icon size={22} />
            {label}
            <strong>{failure ? '—' : n}</strong>
          </div>
        ))}
      </div>
      {!buses.length && <section>Use Add bus to register your first route.</section>}
      {!!buses.length && (
        <div className="filters">
          <label>
            Search fleet
            <input
              type="search"
              placeholder="Bus, route, stop or driver"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Service status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {['Live', 'Offline', 'Idle', 'Cancelled'].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              setQuery('')
              setStatus('')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      <p role="region" aria-label="Fleet results" aria-live="polite">
        {visible.length} of {buses.length} buses shown
      </p>
      {visible.length > 0 && (
        <section className="roster">
          <h2>Routes & stops</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {['Bus', 'Route', 'Stops', 'Status', 'Manage'].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((b) => (
                  <tr key={b.id}>
                    <td data-label="Bus">{b.id}</td>
                    <td data-label="Route">{b.routeId}</td>
                    <td data-label="Stops">{b.stops.map((s) => s.name).join(' → ')}</td>
                    <td>
                      <strong className="badge" data-status={failure ? 'Unknown' : b.status}>
                        {failure ? 'Unknown' : b.status}
                      </strong>
                    </td>
                    <td>
                      <button disabled={!!b.trip} onClick={() => open('Add bus', b)}>
                        Edit route
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {visible.map((b) => (
        <section key={b.id} aria-label={'Bus ' + b.id}>
          <div className="line">
            <h2>{b.id}</h2>
            <strong className="badge" data-status={failure ? 'Unknown' : b.status}>
              {failure ? 'Unknown' : b.status}
            </strong>
          </div>
          <p>{b.stops.map((s) => s.name).join(' → ')}</p>
          <p>
            {b.direction === 'return' ? 'From college' : 'To college'} /{' '}
            {b.departure ? b.departure + ' IST' : 'Time unset'}
          </p>

          {!!b.trip && (
            <form
              key={b.trip}
              onSubmit={(e) => {
                e.preventDefault()
                save('load', { trip: b.trip, passengers: Number(new FormData(e.target).get('count')) })
              }}
            >
              <label>
                Passengers on board
                <input type="number" name="count" min="0" max="999" required />
              </label>
              <button>Update count</button>{' '}
              {b.countedAt && b.passengers + ' reported at ' + when(b.countedAt)}
            </form>
          )}
          <p>
            {b.driver} · Route {b.routeId} / Capacity {b.capacity}
          </p>
          {!failure && b.location && (
            <p>
              {b.location.speed == null ? 'Speed unavailable' : b.location.speed + ' km/h'} ·{' '}
              {b.location.lat}, {b.location.lng} · {when(b.at)}
            </p>
          )}
          <div className="actions">
            <button disabled={!!b.trip} onClick={() => open('Add bus', b)}>
              Edit route
            </button>
            {!!b.trip && b.stops[b.reached + 1] && (
              <button
                onClick={() => {
                  const index = b.reached + 1
                  if (
                    confirm(
                      'Has ' +
                        b.id +
                        ' passed ' +
                        b.stops[index].name +
                        '? This marks the stop unconfirmed and advances tracking.',
                    )
                  )
                    save('skip', { trip: b.trip, index })
                }}
              >
                Mark {b.stops[b.reached + 1].name} unconfirmed
              </button>
            )}
            {b.trip && (
              <button
                onClick={() => confirm('End trip for ' + b.id + '?') && save('end', { trip: b.trip })}
              >
                End trip
              </button>
            )}
            <button
              onClick={() =>
                (!b.paired || confirm('Replace token and end any active trip for ' + b.id + '?')) &&
                save('device', { id: b.id })
              }
            >
              {b.paired ? 'Rotate token' : 'Pair GPS'}
            </button>
            {!!b.paired && (
              <button
                onClick={() =>
                  confirm('Disconnect GPS and end any active trip for ' + b.id + '?') &&
                  save('device', { id: b.id, revoke: true })
                }
              >
                Revoke GPS
              </button>
            )}
            <button
              className="warning"
              onClick={() =>
                confirm(
                  b.cancelled
                    ? 'Restore service?'
                    : 'Cancel service until restored, end any active trip and notify students?',
                ) && save('cancel', { id: b.id, trip: b.trip, cancelled: !b.cancelled })
              }
            >
              {b.cancelled ? 'Restore service' : 'Cancel service'}
            </button>
          </div>
        </section>
      ))}
    </>
  )
}
