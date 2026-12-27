// Coalesce changes while a request is in flight. A full sync outranks GPS-only work.
export function watchFleet(refresh, signal, interval = 30000) {
  let socket,
    retry,
    poll,
    queued,
    busy = false,
    attempts = 0,
    online = false
  let pending = null
  let lastStart = 0
  let started = false

  function schedule(kind) {
    if (signal.aborted) return
    if (pending !== 'sync') pending = kind
    if (busy || queued) return
    queued = setTimeout(run, Math.max(0, lastStart + 750 - Date.now()))
  }

  async function run() {
    queued = null
    if (signal.aborted) return
    busy = true
    const kind = pending
    pending = null
    lastStart = Date.now()
    let success = false
    try {
      success = await refresh(kind)
    } finally {
      busy = false
      if (!signal.aborted) {
        if (success && !started) {
          started = true
          connect()
        }
        if (pending) schedule(pending)
        else if (!success || !online) arm(5000)
      }
    }
  }

  function arm(delay) {
    clearTimeout(poll)
    poll = setTimeout(() => {
      schedule('sync')
      arm(online ? interval : 5000)
    }, delay)
  }

  function disconnected() {
    if (signal.aborted) return
    online = false
    schedule('sync')
    arm(5000)
    const delay = Math.min(30000, 1000 * 2 ** Math.min(attempts++, 5))
    retry = setTimeout(connect, delay + Math.random() * 1000)
  }

  function connect() {
    if (signal.aborted || !window.WebSocket) return
    const url = new URL('/api/live', window.location.href)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    try {
      socket = new window.WebSocket(url)
    } catch {
      disconnected()
      return
    }
    socket.onmessage = (event) => {
      if (signal.aborted) return
      if (!online) {
        online = true
        attempts = 0
        arm(interval)
      }
      schedule(event.data === 'fleet' ? 'fleet' : 'sync')
    }
    socket.onclose = disconnected
  }

  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(queued)
      clearTimeout(poll)
      clearTimeout(retry)
      if (socket?.readyState === 0) socket.onopen = () => socket.close()
      else socket?.close()
    },
    { once: true },
  )
  schedule('sync')
  arm(5000)
}
