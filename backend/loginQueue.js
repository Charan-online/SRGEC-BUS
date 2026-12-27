// Limit concurrent password hashes and keep a short FIFO for legitimate bursts.
function loginQueue(limit = 4, capacity = 32, waitMs = 7000) {
  const queue = new Set()
  let running = 0
  function release() {
    const next = queue.values().next().value
    if (next) next(true)
    else running--
  }
  function acquire(res) {
    if (running < limit) {
      running++
      return Promise.resolve(true)
    }
    if (queue.size >= capacity) return Promise.resolve(false)
    return new Promise((resolve) => {
      function finish(granted) {
        if (!queue.delete(finish)) return
        clearTimeout(timer)
        res.off('close', cancel)
        resolve(granted)
      }
      const cancel = () => finish(false)
      const timer = setTimeout(cancel, waitMs)
      queue.add(finish)
      res.once('close', cancel)
    })
  }
  return { acquire, release }
}
module.exports = loginQueue
