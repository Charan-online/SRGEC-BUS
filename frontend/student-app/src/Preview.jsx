import { useState, useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AuthContext } from './hooks/UseAuth'
import { BusContext } from './hooks/useBus'
import { Status } from './Kit'
const routes = [
  ['B12', 'Gudivada', 'On time', ['Gudivada', 'Nandivada Road', 'Angaluru', 'SRGEC'], 16.437, 80.996],
  ['B07', 'Vijayawada', 'Delayed', ['Vijayawada', 'Kankipadu', 'Gudivada', 'SRGEC'], 16.506, 80.648],
  [
    'B09',
    'Machilipatnam',
    'Cancelled',
    ['Machilipatnam', 'Pedana', 'Kavutaram', 'SRGEC'],
    16.187,
    81.138,
  ],
]
export function PreviewAuth({ children }) {
  const { search, pathname } = useLocation()
  const requested = new URLSearchParams(search).get('role')
  const [role] = useState(() => {
    const value = requested || sessionStorage.getItem('demoRole')
    return ['Student', 'Admin', 'Faculty'].includes(value) ? value : 'Student'
  })
  useEffect(() => {
    sessionStorage.setItem('demoRole', role)
  }, [role])
  const user = {
    role,
    id: role === 'Faculty' ? 'FAC124' : '24CS054',
    name: role === 'Faculty' ? 'Dr. Kavya Rao' : 'Sai Kiran',
  }
  if (requested === 'Admin' && pathname === '/dashboard') return <Navigate to="/office" replace />
  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: true, preview: true, logout: () => location.assign('/') }}
    >
      {children}
    </AuthContext.Provider>
  )
}
export function Preview({ children }) {
  const [tick, set] = useState(0),
    [selected, select] = useState('B12')
  const [start] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => set((n) => n + 1), 3000)
    return () => clearInterval(timer)
  }, [])
  const now = start + tick * 3000
  const buses = routes.map(([id, town, label, names, lat, lng], i) => {
    const point = (f) => ({ lat: lat + (16.349 - lat) * f, lng: lng + (81.048 - lng) * f })
    const stops = names.map((name, j) => ({
      name,
      ...point(j / 3),
      observedAt: j === 0 ? start - 60000 : null,
      etaMinutes: j ? j * 5 - 2 : null,
      am: ['07:15', '07:30', '07:50', '08:15'][j],
      pm: ['17:30', '17:15', '16:55', '16:30'][j],
    }))
    return {
      id,
      routeId: town,
      label,
      stops,
      stop: names[2],
      status: i === 2 ? 'Cancelled' : 'Live',
      at: now,
      capacity: 52,
      countedAt: now,
      passengers: 38 + i,
      departure: '07:15',
      direction: 'college',
      reached: 0,
      location: i === 2 ? null : { ...point(0.19 + (tick % 70) * 0.002), speed: 31 },
      driver: 'Ravi Kumar',
    }
  })
  return (
    <BusContext.Provider
      value={{
        bus: buses.find((b) => b.id === selected),
        buses,
        select,
        choices: buses.slice(0, 2),
        now,
        notices: [
          { id: 1, at: start, bus: 'B12', message: 'Board near the main entrance at Angaluru today.' },
          {
            id: 2,
            at: start - 86400000,
            message: 'Semester pass renewals are open at the transport office.',
          },
        ],
      }}
    >
      {children}
    </BusContext.Provider>
  )
}
export function PreviewOffice() {
  const [q, set] = useState(''),
    [alerts, send] = useState([])
  return (
    <>
      <h1>Transport overview</h1>
      <div className="summary">
        {[
          ['Active buses', '2'],
          ['Registered users', '146'],
          ['Pending fees', '₹24,000'],
          ['Open complaints', '3'],
        ].map(([k, v]) => (
          <div className="panel" key={k}>
            {k}
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <section className="panel">
        <h2>Fleet status</h2>
        <input
          className="field"
          placeholder="Search routes and stops"
          aria-label="Search routes and stops"
          onChange={(e) => set(e.target.value)}
        />
        {routes
          .filter((r) => r.join(' ').toLowerCase().includes(q.toLowerCase()))
          .map(([id, town, label, names]) => (
            <div className="row" key={id}>
              <b>
                {id} · {town}
              </b>
              <Status label={label} />
              <small>{names.join(' → ')}</small>
            </div>
          ))}
      </section>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault()
          send([e.target.message.value, ...alerts])
          e.target.reset()
        }}
      >
        <h2>Announcements & delay alerts</h2>
        <textarea name="message" aria-label="Message" className="field" required />
        <button className="cta">Publish demo alert</button>
        {alerts.map((a, i) => (
          <p key={i}>{a}</p>
        ))}
      </form>
    </>
  )
}
