import { useEffect, useState } from 'react'
import { useBus } from './hooks/useBus'
import useAuth from './hooks/UseAuth'

const key = 'srgec.routes'
const button = 'rounded-xl bg-blue-800 text-white font-medium px-4 py-2'
const push = 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator
export default function Device() {
  const { buses } = useBus()
  const { user } = useAuth()
  const [saved, setSaved] = useState(() => {
    try {
      return !!localStorage.getItem(key)
    } catch {
      return false
    }
  })
  const [minutes, setMinutes] = useState(5)
  const [enabled, setEnabled] = useState(false)
  const [config, setConfig] = useState()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!push) return
    fetch('/api/push')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        setConfig(data)
        if (data.minutes) {
          setEnabled(true)
          setMinutes(data.minutes)
        }
      })
      .catch(() => setMessage('Reconnect to manage alerts.'))
  }, [])
  function save() {
    try {
      if (saved) localStorage.removeItem(key)
      else
        localStorage.setItem(
          key,
          JSON.stringify({
            time: Date.now(),
            routes: buses.map((b) => ({ id: b.id, stops: b.stops.map((s) => s.name) })),
          }),
        )
      setSaved(!saved)
    } catch {
      setMessage('Device storage is unavailable.')
    }
  }
  async function update(on) {
    setBusy(true)
    try {
      if (on && (await Notification.requestPermission()) !== 'granted') throw Error()
      const reg = await navigator.serviceWorker.getRegistration()
      if (!reg?.active) throw Error()
      const old = await reg.pushManager.getSubscription()
      const subscription = on
        ? old ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: config.publicKey,
          }))
        : null
      const result = await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription, minutes }),
      })
      if (!result.ok) throw Error()
      if (!on) await old?.unsubscribe()
      setEnabled(on)
      setMessage(on ? 'Alerts enabled for this session.' : 'Alerts turned off.')
    } catch {
      setMessage('Could not update alerts. Check notification permission and connection.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel space-y-4">
      <h2>On this device</h2>
      <p>
        To install SRGEC Bus, choose Install app in your browser menu or Share and Add to Home Screen on
        iPhone.
      </p>
      <h3 className="font-bold">Offline routes</h3>
      <p>
        Save bus numbers and stop names for up to 24 hours. Anyone using this browser can see them. Use a
        personal device.
      </p>
      <button className={button} disabled={!saved && !buses.length} onClick={save}>
        {saved ? 'Remove saved routes' : 'Save routes offline'}
      </button>
      {saved && (
        <a className="block underline text-blue-800" href="/offline.html">
          View saved routes
        </a>
      )}
      {user.role === 'student' && (
        <>
          <h3 className="font-bold">Office alerts and arrival reminders</h3>
          {push ? (
            <>
              <label>
                Remind me when my bus is about{' '}
                <select
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="border rounded p-1"
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                </select>{' '}
                away.
              </label>
              <div className="flex flex-wrap gap-3">
                <button disabled={!config || busy} className={button} onClick={() => update(true)}>
                  {enabled ? 'Update alerts' : 'Enable alerts'}
                </button>
                {enabled && (
                  <button className="underline" disabled={busy} onClick={() => update(false)}>
                    Turn off alerts
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>Push is unavailable here. Try a supported browser or the installed app.</p>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
