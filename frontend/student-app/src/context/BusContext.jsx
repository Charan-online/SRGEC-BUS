import { watchFleet } from '../../../live.mjs'
import { ranked } from './boarding'
import { useLocation, useNavigate } from 'react-router-dom'
import { expireLocations } from './freshness'
import { useEffect, useState } from 'react'
import { BusContext } from '../hooks/useBus'
import useAuth from '../hooks/UseAuth'

export function BusProvider({ children }) {
  const { user, expire } = useAuth()
  const key = 'srgec.bus.' + user.id
  const [selected, setSelected] = useState(() => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
  const [snapshot, setSnapshot] = useState(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let deadline
    async function refresh() {
      const started = Date.now()
      try {
        const response = await fetch('/api/fleet', {
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        })
        if (controller.signal.aborted) return
        if (response.status === 401) return expire(null)
        if (!response.ok) throw Error()
        const data = await response.json()
        if (controller.signal.aborted) return
        if (data.viewer !== user.id || data.role !== user.role) return location.reload()
        clearTimeout(deadline)
        function publish() {
          const { snapshot, next } = expireLocations(data, Math.max(0, Date.now() - started))
          setSnapshot(snapshot)
          if (Number.isFinite(next)) deadline = setTimeout(publish, next)
        }
        publish()
        return true
      } catch {
        if (controller.signal.aborted) return
        clearTimeout(deadline)
        setSnapshot({ failed: true })
      }
    }
    watchFleet(refresh, controller.signal)
    function resume() {
      if (!document.hidden) {
        setSnapshot(null)
        setRetry((n) => n + 1)
      }
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('online', resume)
    return () => {
      controller.abort()
      clearTimeout(deadline)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('online', resume)
    }
  }, [retry, user, expire])
  const buses = snapshot?.buses ?? []
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(search)
  const targeted = pathname === '/tracking' && ['bus', 'trip', 'alert'].some((key) => params.has(key))
  // A reminder must never fall back to another eligible bus or a later journey.
  const choices = ranked(buses, snapshot?.now)
  const bus = targeted
    ? buses.find(
        (b) => b.id === params.get('bus') && b.trip != null && String(b.trip) === params.get('trip'),
      )
    : buses.find((b) => b.id === selected) || choices[0] || buses[0]
  function select(id) {
    if (targeted) navigate('/tracking', { replace: true })
    setSelected(id)
    try {
      localStorage.setItem(key, id)
    } catch {
      /* Session-only selection */
    }
  }
  return (
    <BusContext.Provider
      value={{
        bus,
        buses,
        select,
        choices,
        now: snapshot?.now,
        unavailableTrip: targeted && !bus,
        notices: snapshot?.notices ?? [],
        loading: !snapshot,
        failed: snapshot?.failed,
        refresh: () => setRetry((n) => n + 1),
      }}
    >
      {children}
    </BusContext.Provider>
  )
}
