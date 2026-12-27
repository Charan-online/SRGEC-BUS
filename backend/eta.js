function distance(a, b) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

// Reuse compiled statements per connection. Results are always read from current data.
const statements = new WeakMap()
function estimate(db, row, bus) {
  if (!statements.has(db)) {
    statements.set(db, {
      speed: db.prepare('SELECT avg(speed) AS mean FROM fixes WHERE trip=? AND at>=? AND speed>=0'),
      history: db.prepare(
        'SELECT stops FROM trips WHERE bus=? AND ended IS NOT NULL ORDER BY id DESC LIMIT 12',
      ),
    })
  }
  const queries = statements.get(db)
  const sample = queries.speed.get(row.trip, row.at - 60000).mean
  const history = queries.history
    .all(row.id)
    .map((t) => JSON.parse(t.stops))
    .filter(
      (route) =>
        route.length === bus.stops.length &&
        route.every(
          (p, i) =>
            p.name === bus.stops[i].name && p.lat === bus.stops[i].lat && p.lng === bus.stops[i].lng,
        ),
    )
  let seconds = 0
  let index = row.reached
  let previous = bus.location
  let km = 0
  for (const stop of bus.stops.slice(row.reached + 1)) {
    km += distance(previous, stop)
    stop.distanceKm = Number(km.toFixed(2))
    index++
    const durations = index
      ? history
          .map((r) => (r[index].observedAt - r[index - 1].observedAt) / 1000)
          .filter((t) => t > 0 && t <= 7200)
          .sort((a, b) => a - b)
      : []
    const leg = distance(previous, stop)
    const span = index && distance(bus.stops[index - 1], stop)
    // Historical times capture bends and delays between confirmed stops.
    if (durations.length >= 3 && span && leg <= span)
      seconds += (durations[Math.floor(durations.length / 2)] * leg) / span
    else seconds += sample >= 5 ? (leg * 3600) / sample : Infinity
    stop.etaMinutes = Number.isFinite(seconds) ? Math.ceil(seconds / 60) : null
    previous = stop
  }
  return bus.stops
}

// Record one forecast per next stop before its approach. Never overwrite with a later estimate.
function forecast(db, trip, bus, at, location, stops, reached) {
  const position = reached + 1
  if (
    !stops[position] ||
    db.prepare('SELECT 1 FROM forecasts WHERE trip=? AND position=?').get(trip, position)
  )
    return
  if (distance(location, stops[position]) < 0.15) return
  const target = estimate(
    db,
    { trip, id: bus, at, reached },
    { location, stops: structuredClone(stops) },
  )[position]
  if (target.etaMinutes > 0)
    db.prepare('INSERT OR IGNORE INTO forecasts VALUES(?,?,?,?)').run(
      trip,
      position,
      at + target.etaMinutes * 60000,
      at,
    )
}
module.exports = { distance, estimate, forecast }
