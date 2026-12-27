import { useCallback, useEffect, useState } from 'react'
import { AuthContext } from '../hooks/UseAuth'

async function request(path, body) {
  const response = await fetch('/api/auth/' + path, {
    signal: AbortSignal.timeout(12000),
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (response.status === 204) return null
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

function clearRoutes() {
  try {
    localStorage.removeItem('srgec.routes')
  } catch {
    /* unavailable */
  }
}
function notifyTabs() {
  clearRoutes()
  try {
    localStorage.setItem('srgec.session', crypto.randomUUID())
  } catch {
    /* Polling remains active */
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)
  const expire = useCallback(() => {
    clearRoutes()
    setUser(null)
  }, [])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    request('session')
      .then((value) => {
        if (active) {
          if (!value) clearRoutes()
          setUser(value)
        }
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    function check(event) {
      if (event.persisted || event.key === 'srgec.session') location.reload()
    }
    window.addEventListener('storage', check)
    window.addEventListener('pageshow', check)
    return () => {
      active = false
      window.removeEventListener('storage', check)
      window.removeEventListener('pageshow', check)
    }
  }, [])
  if (failed)
    return (
      <main className="p-8">
        Unable to verify your session.{' '}
        <button className="underline" onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    )
  if (user === undefined)
    return (
      <p role="status" className="p-8">
        Checking session…
      </p>
    )
  async function login(credentials) {
    setUser(await request('login', credentials))
    notifyTabs()
  }
  async function changePassword(current, password) {
    await request('password', { current, password })
    setUser(null)
    notifyTabs()
  }
  async function logout() {
    setUser(await request('logout', {}))
    notifyTabs()
  }
  return (
    <AuthContext.Provider
      value={{ user, expire, login, logout, changePassword, isAuthenticated: !!user }}
    >
      {children}
    </AuthContext.Provider>
  )
}
