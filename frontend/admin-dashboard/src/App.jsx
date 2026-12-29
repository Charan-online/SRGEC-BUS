import Registration from './Registration'
import { Report, RouteMap } from './Tools'
import api from './api'
import Operations from './Operations'
import useOffice from './useOffice'
import Fleet from './Fleet'
import { useState } from 'react'
import '@fontsource-variable/inter'
import {
  BusFront,
  Bus,
  PlusCircle,
  Users,
  Megaphone,
  Route,
  ClipboardList,
  Activity,
  Moon,
  Sun,
} from 'lucide-react'
import './App.css'
import './office.css'
const icons = {
  Fleet: Bus,
  'Add bus': PlusCircle,
  Students: Users,
  Alerts: Megaphone,
  Trips: Route,
  Audit: ClipboardList,
  Operations: Activity,
}
document.documentElement.dataset.theme = localStorage.getItem('bt-theme') || 'light'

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
  const query = search.trim().toLowerCase()
  const exact = query && records.students.find((s) => s.id.toLowerCase() === query)
  const matches = !query
    ? []
    : exact
      ? [exact]
      : records.students.filter(
          (s) => s.id.toLowerCase().includes(query) || s.name.toLowerCase().includes(query),
        )
  const student = matches.length === 1 ? matches[0] : null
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
      <section>
        <h2>Search Student</h2>
        <input
          type="search"
          aria-label="Find student"
          placeholder="Search by name or ID"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setSelected('')
          }}
        />
        {query && (
          <p role="status">
            {!matches.length
              ? 'No students found.'
              : matches.length > 20
                ? 'Showing the first 20 matches. Refine your search.'
                : matches.length === 1
                  ? '1 student found.'
                  : matches.length + ' students found.'}
          </p>
        )}
        {matches.slice(0, 20).map((s) => (
          <div className="line" key={s.id}>
            <strong>
              {s.name} · {s.id}
            </strong>
            {!student ? (
              <button onClick={() => setSearch(s.id)}>Select student</button>
            ) : records.suspended.includes(s.id) ? (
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
                  confirm('Suspend ' + s.id + ', sign out all sessions and remove all route access?') &&
                  save('suspend', { id: s.id, suspend: true })
                }
              >
                Suspend access
              </button>
            )}
            {student &&
              records.assignments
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
      {student && (
        <div key={student.id}>
          {!records.suspended.includes(student.id) && (
            <form onSubmit={submit('assign')}>
              <h2>Choose a route and boarding stop</h2>
              <div className="fields">
                <label>
                  Student ID
                  <input name="student" readOnly value={student.id} />
                </label>

                <label>
                  Route
                  <select
                    name="bus"
                    required
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                  >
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
          )}{' '}
          <form onSubmit={submit('reset')}>
            <h2>Reset student password</h2>
            <div className="fields">
              <label>
                Student ID
                <input readOnly name="id" value={student.id} />
              </label>
              <label>
                New password
                <input
                  type="password"
                  required
                  minLength={12}
                  name="password"
                  autoComplete="new-password"
                />
              </label>
            </div>
            <button>Reset password</button>
          </form>
        </div>
      )}{' '}
    </>
  )
}

export default function App() {
  const [dark, toggle] = useState(document.documentElement.dataset.theme === 'dark')
  const [tab, setTab] = useState('Fleet')
  const [edit, setEdit] = useState(null)
  const [message, setMessage] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const view = ['Students', 'Trips', 'Audit', 'Operations'].includes(tab) ? tab.toLowerCase() : 'fleet'
  const { data, failure } = useOffice(view, revision)
  const [pendingCredentials, setPendingCredentials] = useState(false)
  function open(name, bus = null) {
    if (tab === 'Students' && name !== tab && pendingCredentials) {
      if (!confirm('Leave Students and discard undownloaded passwords?')) return
      setPendingCredentials(false)
    }
    setTab(name)
    setEdit(bus)
    setMessage('')
    setToken('')
  }
  async function runRegistration(task) {
    setBusy(true)
    setMessage('')
    try {
      await task()
    } finally {
      setBusy(false)
    }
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
            SRGEC BusTrack <span>Transport office</span>
          </strong>
          <button
            aria-label="Dark mode"
            aria-pressed={dark}
            onClick={() => {
              const value = dark ? 'light' : 'dark'
              document.documentElement.dataset.theme = value
              localStorage.setItem('bt-theme', value)
              toggle(!dark)
            }}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <a href="/dashboard">Tracking map</a>
          <button
            disabled={busy}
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
          <strong>
            <BusFront /> SRGEC BusTrack
          </strong>
          {['Fleet', 'Add bus', 'Students', 'Alerts', 'Trips', 'Audit', 'Operations'].map((name) => {
            const Icon = icons[name]
            return (
              <button disabled={busy} key={name} aria-pressed={tab === name} onClick={() => open(name)}>
                <Icon size={19} />
                {name}
              </button>
            )
          })}
        </nav>
        {message && <p role="status">{message}</p>}
        {token && (
          <section>
            <h2>Device token · Save securely now</h2>
            <p>Store the token securely on the GPS device for this bus.</p>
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
        {!data && !failure && <p className="skeleton">Loading office data…</p>}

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
            {tab === 'Students' && (
              <Registration
                buses={buses}
                run={runRegistration}
                pending={setPendingCredentials}
                refresh={() => setRevision((n) => n + 1)}
              >
                <Students buses={buses} records={records} save={save} />
              </Registration>
            )}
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
