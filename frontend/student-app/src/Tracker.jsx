import { useEffect, useRef, useState } from 'react'
import { Bus, Radio } from 'lucide-react'

async function send(token, action, data = {}, signal) {
  const timeout = AbortSignal.timeout(10000)
  const response = await fetch('/api/gps/' + action, {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (response.status === 204) return
  const result = await response.json()
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status })
  return result
}

function locate() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 12000,
    })
  })
}

const primary = 'w-full bg-blue-700 text-white rounded-xl p-4 font-semibold'
export default function Tracker() {
  const device = useRef(null)
  const current = useRef(null)
  const [existing, setExisting] = useState(false)
  const [bus, setBus] = useState('')
  const [phase, setPhase] = useState('pair')
  const [message, setMessage] = useState('')
  const [updated, setUpdated] = useState('')
  useEffect(() => {
    const leave = () => {
      current.current?.abort()
      current.current = null
      device.current = null
      setUpdated('')
      setPhase('pair')
      setBus('')
      setMessage('Tracking stopped on this phone. Check trip status with the transport office.')
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      current.current?.abort()
    }
  }, [])

  async function login(event) {
    event.preventDefault()
    const body = JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)))
    event.currentTarget.reset()
    setPhase('checking')
    try {
      const response = await fetch('/api/driver/login', {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
      })
      const data = await response.json()
      if (!response.ok) throw Error(data.error)
      await identify(data.token)
    } catch {
      setPhase('pair')
      setMessage('Unable to sign in. Check credentials and bus availability.')
    }
  }
  async function pair(event) {
    event.preventDefault()
    const token = new FormData(event.currentTarget).get('token').trim()
    if (!/^[a-f0-9]{64}$/.test(token)) return setMessage('Enter a valid 64-character device token.')
    event.currentTarget.reset()
    await identify(token)
  }
  async function identify(token) {
    setPhase('checking')
    setMessage('Checking device…')
    try {
      const info = await send(token, 'identify')
      device.current = { token, trip: info.trip }
      setExisting(!!info.trip)
      setBus(info.bus)
      setPhase('ready')
      setMessage(
        info.trip
          ? 'An active trip exists. Resume only if this is the same journey.'
          : 'Ready to start.',
      )
    } catch (error) {
      setPhase('pair')
      setMessage(
        error.status === 401 ? 'Unknown or disabled device.' : 'Could not connect. Please try again.',
      )
    }
  }

  async function stop(reason = 'Trip ended.') {
    current.current?.abort()
    current.current = null
    const entry = device.current
    setPhase('ending')
    setUpdated('')
    setMessage('Location sharing stopped. Closing trip…')
    try {
      if (entry.trip) await send(entry.token, 'end', { trip: entry.trip })
    } catch (error) {
      if (![401, 409].includes(error.status)) {
        setPhase('retry')
        setMessage(
          'Sharing stopped. The server did not confirm trip closure. Retry or contact the office.',
        )
        return
      }
    }
    device.current = null
    setBus('')
    setMessage(reason)
    setPhase('pair')
  }

  async function start() {
    if (!navigator.geolocation || !window.isSecureContext)
      return setMessage('Use a secure browser with location support.')
    const controller = new AbortController()
    const { signal } = controller
    current.current = controller
    const entry = device.current
    setPhase('starting')
    setMessage('Waiting for location permission…')
    try {
      const initial = await locate()
      if (signal.aborted) return
      if (initial.coords.accuracy > 80) {
        setMessage('Weak GPS signal. Move into clear reception and try again.')
        setPhase('ready')
        return
      }
      setMessage('Opening trip…')
      const result = await send(entry.token, 'start', {}, signal)
      if (signal.aborted) return
      entry.trip = result.trip
      entry.started = result.started
    } catch (error) {
      if (signal.aborted) return
      setPhase('ready')
      setMessage(
        error.code === 1
          ? 'Location permission denied. Enable location before starting.'
          : 'Could not start. Check GPS and connection, then retry or check trip status with the office.',
      )
      return
    }
    setPhase('sharing')
    setMessage('Waiting for a fresh GPS reading…')
    let pending
    let delay = 5000
    let lastAt = entry.started - 1
    async function tick() {
      if (signal.aborted) return
      try {
        if (!pending || Date.now() - pending.timestamp > 15000) pending = await locate()
        const { coords, timestamp } = pending
        pending = null
        if (signal.aborted) return
        const at = Math.trunc(timestamp)
        if (at <= lastAt || Date.now() - at > 15000) {
          setMessage('Waiting for a new GPS reading. Check automatic date and time on this phone.')
          delay = 2000
        } else if (coords.accuracy > 80) {
          setMessage('Waiting for a more accurate GPS reading…')
        } else {
          const speed = coords.speed == null ? null : Math.round(coords.speed * 3.6)
          pending = { coords, timestamp }
          await send(
            entry.token,
            'location',
            { trip: entry.trip, at, lat: coords.latitude, lng: coords.longitude, speed },
            signal,
          )
          if (signal.aborted) return
          pending = null
          lastAt = at
          setUpdated(new Date(timestamp).toLocaleTimeString('en-IN'))
          setMessage('Location delivered')
          delay = 5000
        }
      } catch (error) {
        if (signal.aborted) return
        if (error.code === 1) return stop('Location permission lost. Sharing stopped.')
        if (error.status === 401 || error.message === 'Trip is not active')
          return stop('Device or trip is no longer active. Check with the office.')
        if (error.status && error.status < 500) pending = null
        delay = pending ? 2000 : Math.min(20000, delay * 2)
        setMessage('GPS update failed. Retrying in ' + delay / 1000 + ' seconds.')
      }
      if (!signal.aborted) setTimeout(tick, delay)
    }
    tick()
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 px-4 py-10">
      <div className="max-w-md mx-auto space-y-5">
        <div className="flex gap-2 items-center text-blue-700 font-bold">
          <Bus /> SRGEC Transport
        </div>
        <h1>Vehicle tracker</h1>
        <section className="panel space-y-5 wrap-anywhere">
          {bus && <h2>Bus {bus}</h2>}
          {phase === 'pair' && (
            <form onSubmit={login} className="space-y-3">
              <label>
                Driver ID
                <input className="block border rounded p-2 w-full" name="id" required />
              </label>
              <label>
                Password
                <input
                  className="block border rounded p-2 w-full"
                  name="password"
                  type="password"
                  required
                />
              </label>
              <button className={primary}>Driver sign in</button>
            </form>
          )}
          {phase === 'pair' && (
            <form className="space-y-4" onSubmit={pair}>
              <label className="block font-semibold">
                Device token
                <input
                  type="password"
                  required
                  name="token"
                  autoComplete="off"
                  className="block mt-2 rounded-xl border border-slate-300 p-3 w-full"
                />
              </label>
              <button className={primary}>Verify bus</button>
            </form>
          )}
          {message && <p role="status">{message}</p>}
          {phase === 'ready' && (
            <>
              <p>
                Starting shares this phone’s location and speed with the transport office and students on
                this route. GPS readings are retained for seven days.
              </p>
              <button className={primary} onClick={start}>
                {existing ? 'Resume sharing' : 'Start sharing'}
              </button>
              {existing && (
                <button className="underline" onClick={() => stop()}>
                  Close existing trip
                </button>
              )}
              <button className="block underline" onClick={() => location.reload()}>
                Change device
              </button>
            </>
          )}
          {phase === 'sharing' && (
            <>
              <p className="flex gap-2 items-center text-blue-700 font-semibold">
                <Radio /> Sharing enabled
              </p>
              {updated && <p>Last confirmed update · {updated}</p>}
              <button
                className="w-full rounded-xl bg-red-700 text-white p-4 font-semibold"
                onClick={() => stop()}
              >
                Stop sharing and end trip
              </button>
            </>
          )}
          {phase === 'retry' && (
            <button className={primary} onClick={() => stop()}>
              Retry closing trip
            </button>
          )}
        </section>
        <p className="text-slate-600">
          Set up while parked. Keep this page open and the screen awake. Locking the phone or switching
          apps can interrupt updates. End the trip before leaving the vehicle.
        </p>
      </div>
    </main>
  )
}
