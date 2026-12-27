import { Drivers, Import, Report, RouteMap } from './Tools'
import api from './api'
import Operations from './Operations'
import useOffice from './useOffice'
import Fleet from './Fleet'
import { useState } from 'react'
import './App.css'

const when = (value) => new Date(value).toLocaleString('en-IN')
function BusEditor({ bus, save, buses }) {
  const [rows, setRows] = useState(bus?.stops || [{}, {}])
  function submit(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const id = form.get('id')
    if (!bus && buses.some((b) => b.id === id)) return alert('Select the existing bus to edit it.')
    const stops = rows.map((_, i) => ({
      name: form.get('name' + i),
      lat: Number(form.get('lat' + i)),
      lng: Number(form.get('lng' + i)),
    }))
    save('buses', {
      id,
      direction: form.get('direction'),
      departure: form.get('departure'),
      routeId: form.get('routeId').trim() || id,
      driver: form.get('driver'),
      capacity: Number(form.get('capacity')),
      enabled: form.has('enabled'),
      stops,
    })
  }
  return (
    <form onSubmit={submit}>
      <h2>{bus ? 'Edit ' + bus.id : 'Add a bus'}</h2>
      <div className="fields">
        <label>
          Bus ID
          <input name="id" required readOnly={!!bus} defaultValue={bus?.id} maxLength={64} />
        </label>
        <label>
          Route ID (shared by buses on this route)
          <input
            name="routeId"
            maxLength={64}
            placeholder="Defaults to bus ID"
            defaultValue={bus?.routeId}
          />
        </label>
        <label>
          Direction
          <select name="direction" defaultValue={bus?.direction || 'college'}>
            <option value="college">To college</option>
            <option value="return">From college</option>
          </select>
        </label>
        <label>
          Daily departure (IST)
          <input type="time" name="departure" defaultValue={bus?.departure || ''} />
        </label>
        <label>
          Driver
          <input name="driver" required defaultValue={bus?.driver} maxLength={100} />
        </label>
        <label>
          Capacity
          <input type="number" min="1" max="200" required name="capacity" defaultValue={bus?.capacity} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" name="enabled" defaultChecked={bus ? !!bus.enabled : true} /> In service
      </label>
      <h3>Stops toward college (reversed on return)</h3>
      <RouteMap rows={rows} setRows={setRows} />
      {rows.map((row, i) => (
        <div className="fields" key={i}>
          <label>
            Stop {i + 1}
            <input
              required
              name={'name' + i}
              value={row.name ?? ''}
              onChange={(e) =>
                setRows(rows.map((r, k) => (k === i ? { ...r, name: e.target.value } : r)))
              }
              maxLength={100}
            />
          </label>
          {['lat', 'lng'].map((axis, j) => (
            <label key={axis}>
              {j ? 'Longitude' : 'Latitude'}
              <input
                required
                type="number"
                step="any"
                min={j ? -180 : -90}
                max={j ? 180 : 90}
                name={axis + i}
                value={row[axis] ?? ''}
                onChange={(e) =>
                  setRows(rows.map((r, k) => (k === i ? { ...r, [axis]: e.target.value } : r)))
                }
              />
            </label>
          ))}
        </div>
      ))}
      <div className="actions">
        <button type="button" disabled={rows.length >= 100} onClick={() => setRows([...rows, {}])}>
          Add stop
        </button>
        <button type="button" disabled={rows.length <= 2} onClick={() => setRows(rows.slice(0, -1))}>
          Remove last stop
        </button>
        <button className="primary">Save bus</button>
      </div>
    </form>
  )
}

function Students({ records, buses, save }) {
  const [selected, setSelected] = useState('')
  const [search, setSearch] = useState('')
  const routes = new Map()
  for (const b of buses.filter((b) => b.enabled)) {
    if (!routes.has(b.routeId)) routes.set(b.routeId, new Set())
    for (const stop of b.stops) routes.get(b.routeId).add(stop.name)
  }
  const submit = (path) => async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if (path === 'reset' && !confirm('Reset password and sign out ' + values.id + '?')) return
    if (await save(path, values)) {
      form.reset()
      if (path === 'assign') setSelected('')
    }
  }
  return (
    <>
      <form onSubmit={submit('students')}>
        <h2>Register student</h2>
        <div className="fields">
          <label>
            Student ID
            <input name="id" required maxLength={64} />
          </label>
          <label>
            Full name
            <input name="name" required maxLength={100} />
          </label>
          <label>
            Password
            <input type="password" name="password" autoComplete="new-password" required minLength={12} />
          </label>
        </div>
        <button className="primary">Create account</button>
      </form>
      <form onSubmit={submit('assign')}>
        <h2>Choose a route and boarding stop</h2>
        <div className="fields">
          <label>
            Student ID
            <input list="students" name="student" required />
          </label>
          <datalist id="students">
            {records.students
              .filter((s) => !records.suspended.includes(s.id))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </datalist>
          <label>
            Route
            <select name="bus" required value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose route</option>
              {Array.from(routes.keys(), (id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
          </label>
          <label>
            Boarding stop
            <select name="stop" required key={selected}>
              <option value="">Choose stop</option>
              {Array.from(routes.get(selected) || [], (name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        </div>
        <button className="primary">Save assignment</button>
      </form>
      <section>
        <h2>Student directory</h2>
        <input
          type="search"
          aria-label="Find student"
          placeholder="Search by name or ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {records.students
          .filter((s) => (s.id + ' ' + s.name).toLowerCase().includes(search.toLowerCase()))
          .map((s) => (
            <div className="line" key={s.id}>
              <strong>
                {s.name} · {s.id}
              </strong>
              {records.suspended.includes(s.id) ? (
                <button
                  onClick={() =>
                    confirm('Restore access for ' + s.id + ' using their current password?') &&
                    save('suspend', { id: s.id, suspend: false })
                  }
                >
                  Restore access
                </button>
              ) : (
                <button
                  onClick={() =>
                    confirm(
                      'Suspend ' + s.id + ', sign out all sessions and remove all route access?',
                    ) && save('suspend', { id: s.id, suspend: true })
                  }
                >
                  Suspend access
                </button>
              )}
              {records.assignments
                .filter((a) => a.student === s.id)
                .map((a) => (
                  <button
                    key={a.bus}
                    onClick={() =>
                      confirm('Remove ' + s.id + ' from ' + a.bus + '?') &&
                      save('assign', { ...a, stop: null })
                    }
                  >
                    {a.bus} · {a.stop} · Remove
                  </button>
                ))}
            </div>
          ))}
      </section>
      <form onSubmit={submit('reset')}>
        <h2>Reset student password</h2>
        <div className="fields">
          <label>
            Student ID
            <input required name="id" list="students" />
          </label>
          <label>
            New password
            <input type="password" required minLength={12} name="password" autoComplete="new-password" />
          </label>
        </div>
        <button>Reset password</button>
      </form>
    </>
  )
}

export default function App() {
  const [tab, setTab] = useState('Fleet')
  const [edit, setEdit] = useState(null)
  const [message, setMessage] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const view = ['Students', 'Drivers', 'Trips', 'Audit', 'Operations'].includes(tab)
    ? tab.toLowerCase()
    : 'fleet'
  const { data, failure } = useOffice(view, revision)
  function open(name, bus = null) {
    setTab(name)
    setEdit(bus)
    setMessage('')
    setToken('')
  }
  async function save(path, body) {
    if (busy) return false
    setBusy(true)
    setMessage('')
    setToken('')
    try {
      const result = await api('admin/' + path, body)
      if (path === 'buses') open('Fleet')
      if (result?.token) setToken(body.id + ' · ' + result.token)
      setMessage('Changes saved.')
      setRevision((n) => n + 1)
      return true
    } catch (error) {
      setMessage(error.message + ' Check the current records before retrying.')
      return false
    } finally {
      setBusy(false)
    }
  }
  const { buses = [], records, notices = [] } = data || {}
  return (
    <>
      <a href="#office-content" className="skip">
        Skip navigation
      </a>
      <header>
        <div className="bar">
          <strong>
            SRGEC <span>Transport office</span>
          </strong>
          <a href="/dashboard">Tracking map</a>
          <button
            onClick={async () => {
              try {
                await api('auth/logout', {})
                try {
                  localStorage.setItem('srgec.session', crypto.randomUUID())
                } catch {
                  /* Other tabs poll */
                }
                location.replace('/')
              } catch {
                setMessage('Could not sign out. Retry.')
              }
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <main id="office" tabIndex={-1}>
        <nav aria-label="Office sections">
          {['Fleet', 'Add bus', 'Students', 'Alerts', 'Trips', 'Drivers', 'Audit', 'Operations'].map(
            (name) => (
              <button key={name} aria-pressed={tab === name} onClick={() => open(name)}>
                {name}
              </button>
            ),
          )}
        </nav>
        {message && <p role="status">{message}</p>}
        {token && (
          <section>
            <h2>Device token · Save securely now</h2>
            <p>Open /tracker/ on the vehicle phone and enter the token after the bus ID.</p>
            <code>{token}</code> <button onClick={() => setToken('')}>Hide</button>
          </section>
        )}
        {failure && <p role="alert">Connection lost. Live data unavailable. Retrying…</p>}
        {!failure &&
          buses.some((b) => b.status === 'Offline' && data.now - (b.at ?? b.started) >= 45000) && (
            <p role="alert">
              GPS signal lost for{' '}
              {buses
                .filter((b) => b.status === 'Offline' && data.now - (b.at ?? b.started) >= 45000)
                .map((b) => b.id)
                .join(', ')}
              . Contact the driver or end the trip in Fleet.
            </p>
          )}
        {!data && !failure && <p>Loading office data…</p>}

        {data && (
          <fieldset id="office-content" tabIndex={-1} disabled={busy || failure}>
            {tab === 'Operations' && <Operations data={records} />}
            {tab === 'Fleet' && (
              <Fleet
                buses={buses}
                studentCount={records.studentCount}
                failure={failure}
                open={open}
                save={save}
              />
            )}
            {tab === 'Add bus' && (
              <BusEditor bus={edit} key={edit?.id || ''} buses={buses} save={save} />
            )}
            {tab === 'Students' && <Students buses={buses} records={records} save={save} />}
            {tab === 'Students' && <Import save={save} />}
            {tab === 'Drivers' && <Drivers records={records} buses={buses} save={save} />}
            {tab === 'Trips' && <Report api={api} buses={buses} />}
            {tab === 'Audit' && (
              <section>
                <h2>Latest 200 admin actions</h2>
                {records.audit.map((a) => (
                  <p key={a.id}>
                    {when(a.at)} / {a.actor} / {a.action} / {a.target} / HTTP {a.status}
                  </p>
                ))}
              </section>
            )}
            {tab === 'Alerts' && (
              <>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const form = e.currentTarget
                    const fields = new FormData(form)
                    const bus = fields.get('bus') || null
                    if (
                      confirm('Publish to ' + (bus || 'all students') + '?') &&
                      (await save('notices', { bus, message: fields.get('message') }))
                    )
                      form.reset()
                  }}
                >
                  <h2>Publish an alert</h2>
                  <label>
                    Audience
                    <select name="bus">
                      <option value="">All students</option>
                      {buses.map((b) => (
                        <option key={b.id}>{b.id}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Message
                    <textarea name="message" maxLength={500} required rows={4} />
                  </label>
                  <button className="primary">Publish</button>
                </form>
                {notices.map((n) => (
                  <section key={n.id}>
                    <strong>
                      {n.bus || 'All students'} · {when(n.at)}
                    </strong>
                    <p>{n.message}</p>
                  </section>
                ))}
              </>
            )}
            {tab === 'Trips' && (
              <section>
                <h2>Last 100 trips</h2>
                {!records.trips.length && <p>No trips recorded.</p>}
                {records.trips.map((t) => (
                  <div className="line" key={t.id}>
                    <strong>
                      {t.bus} · #{t.id}
                    </strong>
                    <span>
                      {when(t.started)} — {t.ended ? when(t.ended) : 'In progress'}
                    </span>
                    <span>{t.observed} GPS arrivals</span>
                  </div>
                ))}
              </section>
            )}
          </fieldset>
        )}
      </main>
    </>
  )
}
