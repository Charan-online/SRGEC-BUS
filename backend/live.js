const { WebSocketServer, WebSocket } = require('ws')

// Signals carry no fleet data. The existing HTTP endpoint remains authoritative.
module.exports = function live(db, lookup, sessionId, secure) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 128, perMessageDeflate: false })
  const recipients = db.prepare(`
    SELECT DISTINCT student FROM eligible WHERE bus IN (SELECT value FROM json_each(?))
  `)
  const pending = new Set()
  let timer,
    heartbeat,
    all = false,
    closed = false

  function valid(socket) {
    const user = lookup.get(socket.session, Date.now())
    if (user?.id === socket.viewer.id && user.role === socket.viewer.role) return true
    socket.close(4001, 'Session ended')
    return false
  }

  function flush() {
    timer = null
    const students = all
      ? null
      : new Set(recipients.all(JSON.stringify([...pending])).map((r) => r.student))
    for (const client of sockets.clients) {
      if (client.readyState !== WebSocket.OPEN) continue
      if (!all && client.viewer.role !== 'admin' && !students.has(client.viewer.id)) continue
      if (!valid(client)) continue
      if (client.bufferedAmount > 4096) client.terminate()
      else client.send(all ? 'sync' : 'fleet')
    }
    pending.clear()
    all = false
  }

  function changed(bus) {
    if (closed || !sockets.clients.size) return
    if (bus) pending.add(bus)
    else all = true
    timer ??= setTimeout(flush, 200)
  }

  function attach(server) {
    server.on('upgrade', (req, connection, head) => {
      const host = req.headers.host
      const origin = req.headers.origin
      const local = host?.startsWith('127.0.0.1:') || host?.startsWith('localhost:')
      const sameOrigin =
        origin === 'https://' + host || ((!secure || local) && origin === 'http://' + host)
      if (closed || !host || !sameOrigin || req.url !== '/api/live' || sockets.clients.size >= 5000)
        return connection.destroy()
      const session = sessionId(req)
      const viewer = lookup.get(session, Date.now())
      if (!viewer) return connection.destroy()
      sockets.handleUpgrade(req, connection, head, (client) => {
        client.session = session
        client.viewer = viewer
        client.alive = true
        client.on('pong', () => {
          client.alive = true
        })
        client.on('error', () => client.terminate())
        client.on('message', () => client.close(1008, 'Receive only'))
        client.send('sync')
      })
    })
    heartbeat = setInterval(() => {
      for (const client of sockets.clients) {
        if (!client.alive) client.terminate()
        else if (client.readyState === WebSocket.OPEN && valid(client)) {
          client.alive = false
          client.ping()
        }
      }
    }, 20000)
    heartbeat.unref()
    server.once('close', close)
  }

  function close() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    clearInterval(heartbeat)
    for (const client of sockets.clients) client.terminate()
    sockets.close()
  }
  function revoke(session) {
    for (const client of sockets.clients) {
      if (client.session === session) client.close(4001, 'Session ended')
    }
  }
  return { attach, changed, close, revoke, count: () => sockets.clients.size }
}
