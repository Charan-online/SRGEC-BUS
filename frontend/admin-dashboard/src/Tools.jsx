import { useState, useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Papa from 'papaparse'

export function RouteMap({ rows, setRows }) {
  const host = useRef(null)
  const map = useRef(null)
  const [index, select] = useState(0)
  const active = Math.min(index, rows.length - 1)
  useEffect(() => {
    const layer = L.map(host.current, { zoomAnimation: false }).setView([16.45, 80.99], 11)
    map.current = layer
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(layer)
    return () => {
      layer.remove()
    }
  }, [])
  useEffect(() => {
    const layer = map.current
    const group = L.layerGroup().addTo(layer)
    const points = []
    rows.forEach(({ lat, lng }, i) => {
      if (lat == null || lng == null || lat === '' || lng === '') return
      const point = [+lat, +lng]
      points.push(point)
      L.circleMarker(point, { radius: 9, color: i === active ? '#b45309' : '#164caa', fillOpacity: 1 })
        .bindTooltip(String(i + 1), { permanent: true, direction: 'top' })
        .addTo(group)
    })
    L.polyline(points, { interactive: false }).addTo(group)
    if (points.length && !layer.hasRoute) {
      layer.fitBounds(points, { animate: false, maxZoom: 15, padding: [25, 25] })
      layer.hasRoute = true
    }
    function place({ latlng }) {
      setRows((old) =>
        old.map((r, i) =>
          i === active ? { ...r, lat: latlng.lat.toFixed(6), lng: latlng.lng.toFixed(6) } : r,
        ),
      )
    }
    layer.on('click', place)
    return () => {
      layer.off('click', place)
      group.remove()
    }
  }, [rows, active, setRows])
  return (
    <>
      <label>
        Click the map to place
        <select value={active} onChange={(e) => select(+e.target.value)}>
          {rows.map((r, i) => (
            <option key={i} value={i}>
              Stop {i + 1} {r.name}
            </option>
          ))}
        </select>
      </label>
      <div ref={host} style={{ height: 300, isolation: 'isolate' }} />
    </>
  )
}

export function Import({ save }) {
  const [rows, set] = useState([])
  const [error, warn] = useState('')
  return (
    <section>
      <h2>Import students</h2>
      <p>
        CSV header: id,name,password,route,stop. Leave both route and stop blank if unknown. Use 12+
        character passwords. Maximum 50 rows.
      </p>
      <input
        type="file"
        accept=".csv"
        aria-label="Student CSV"
        onChange={(e) => {
          const file = e.target.files[0]
          set([])
          warn('')
          if (!file) return
          if (file.size > 30000) return warn('Split this file into smaller batches.')
          Papa.parse(file, {
            header: true,
            skipEmptyLines: 'greedy',
            complete: ({ data, errors, meta }) => {
              if (
                errors.length ||
                !['id,name,password', 'id,name,password,route,stop'].includes(meta.fields.join(',')) ||
                !data.length ||
                data.length > 50
              )
                return warn('Check CSV headers, columns and row count.')
              set(data)
            },
          })
        }}
      />
      <p role="alert">{error}</p>
      {!!rows.length && (
        <>
          <p>{rows.map((r) => r.id).join(', ')}</p>
          <button
            type="button"
            onClick={async () => {
              if (await save('import', { rows })) set([])
            }}
          >
            Import {rows.length} students
          </button>
        </>
      )}
    </section>
  )
}

export function Drivers({ records, buses, save }) {
  return (
    <section>
      <h2>Driver accounts</h2>
      <p>Sign in at /tracker/ while parked. Access lasts 12 hours.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          if (await save('drivers', Object.fromEntries(new FormData(form)))) form.reset()
        }}
      >
        <div className="fields">
          <label>
            Driver ID
            <input name="id" required />
          </label>
          <label>
            Driver name
            <input name="name" required />
          </label>
          <label>
            Bus
            <select name="bus" required>
              {buses.map((b) => (
                <option key={b.id}>{b.id}</option>
              ))}
            </select>
          </label>
          <label>
            Password
            <input name="password" type="password" minLength={12} autoComplete="new-password" required />
          </label>
        </div>
        <button className="primary">Create driver</button>
      </form>
      {records.drivers.map((d) => (
        <div className="line" key={d.id}>
          {d.name} ({d.id}) / {d.bus}
          <button
            onClick={() =>
              confirm('Revoke access and remove ' + d.id + '?') &&
              save('drivers', { id: d.id, remove: true })
            }
          >
            Remove driver
          </button>
        </div>
      ))}
    </section>
  )
}

const iso = (time) => new Date(time).toISOString()
const localTime = (time) => new Date(time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })

function download(rows, file) {
  const blob = new Blob([Papa.unparse(rows, { escapeFormulae: true })], {
    type: 'text/csv;charset=utf-8',
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = file
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function Report({ api, buses }) {
  const [rows, set] = useState([])
  const [status, message] = useState('')
  const [gaps, filter] = useState(false)
  const [busy, setBusy] = useState(false)
  async function run(e) {
    e.preventDefault()
    const { bus, start, end } = Object.fromEntries(new FormData(e.target))
    const params = new URLSearchParams({ bus })
    if (start) params.set('from', Date.parse(start + 'T00:00:00+05:30'))
    if (end) params.set('to', Date.parse(end + 'T00:00:00+05:30') + 86400000)
    set([])
    filter(false)
    setBusy(true)
    message('Loading...')
    try {
      const trips = await api('admin/report?' + params)
      set(trips)
      message(trips.length + ' trips found')
    } catch (err) {
      message(err.message)
    } finally {
      setBusy(false)
    }
  }
  const ended = rows.filter((t) => t.ended != null)
  const incomplete = ended.filter((t) => t.observed < t.total)
  const visible = gaps ? incomplete : rows
  const total = ended.reduce((n, t) => n + t.total, 0)
  const confirmed = ended.reduce((n, t) => n + t.observed, 0)
  return (
    <section>
      <h2>Trip report</h2>
      <form
        onSubmit={run}
        onChange={() => {
          set([])
          message('')
        }}
      >
        <fieldset disabled={busy}>
          <div className="fields">
            <label>
              Bus
              <select name="bus">
                <option value="">All buses</option>
                {buses.map((b) => (
                  <option key={b.id}>{b.id}</option>
                ))}
              </select>
            </label>
            <label>
              From (IST)
              <input type="date" name="start" />
            </label>
            <label>
              Through (IST)
              <input type="date" name="end" />
            </label>
          </div>
          <button className="primary">Run report</button>
        </fieldset>
      </form>
      <p aria-live="polite">{status}</p>
      {!!rows.length && (
        <>
          <h3>GPS coverage for ended trips</h3>
          <div className="metrics">
            {[
              ['Ended trips', ended.length],
              ['Confirmed stops', confirmed],
              ['Unconfirmed stops', total - confirmed],
              ['Coverage', total ? ((100 * confirmed) / total).toFixed(1) + '%' : 'N/A'],
            ].map(([label, value]) => (
              <div key={label}>
                {label}
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p>Missing GPS evidence does not establish that a bus missed a stop. Times shown in IST.</p>
          <label>
            <input type="checkbox" checked={gaps} onChange={(e) => filter(e.target.checked)} /> Only
            ended trips with unconfirmed stops ({incomplete.length})
          </label>
          {!!visible.length && (
            <div className="line">
              <button
                onClick={() =>
                  download(
                    visible.map((t) => ({
                      trip: t.id,
                      bus: t.bus,
                      start: iso(t.started),
                      end: t.ended ? iso(t.ended) : 'Active',
                      minutes: t.ended ? Math.round((t.ended - t.started) / 60000) : '',
                      observed: t.observed,
                      total: t.total,
                    })),
                    'trips.csv',
                  )
                }
              >
                Download CSV (UTC)
              </button>
              <button
                onClick={() =>
                  download(
                    visible.flatMap((t) =>
                      t.arrivals.map((a, i) => ({
                        trip: t.id,
                        bus: t.bus,
                        start: iso(t.started),
                        sequence: i + 1,
                        stop: a.name,
                        status: a.status,
                        arrival: a.observedAt == null ? '' : iso(a.observedAt),
                      })),
                    ),
                    'stops.csv',
                  )
                }
              >
                Download stops (UTC)
              </button>
            </div>
          )}
          {visible.map((t) => (
            <details key={t.id} className="trip-review">
              <summary>
                {t.bus} / #{t.id} / {localTime(t.started)} /{' '}
                {t.ended ? Math.round((t.ended - t.started) / 60000) + ' min' : 'Active'} / {t.observed}{' '}
                of {t.total} stops confirmed
              </summary>
              <ol>
                {t.arrivals.map((a, i) => (
                  <li key={i}>
                    {a.name} &middot; {a.status} {a.observedAt != null && localTime(a.observedAt)}
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </>
      )}
    </section>
  )
}
