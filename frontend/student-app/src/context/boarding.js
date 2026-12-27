export function seats(b, now = Date.now()) {
  return b.countedAt && now - b.countedAt < 300000 ? Math.max(0, b.capacity - b.passengers) : null
}
export function boarding(b, now = Date.now()) {
  if (b.status === 'Cancelled') return 'Cancelled'
  if (b.direction === 'return') return 'From college'
  if (b.status !== 'Live') return b.status === 'Idle' && b.departure ? 'Scheduled' : b.status
  const i = b.stops.findIndex((s) => s.name === b.stop)
  if (i < 0 || i === b.stops.length - 1) return 'No pickup'
  if (i <= b.reached) return 'Stop reached or passed'
  if (seats(b, now) === 0) return 'Full'
  const stop = b.stops[i]
  return stop.etaMinutes == null ? 'ETA unknown' : stop.etaMinutes <= 5 ? 'Arriving soon' : 'Approaching'
}
export function ranked(buses, now = Date.now()) {
  const target = (b) => b.stops.find((s) => s.name === b.stop)
  return buses
    .filter((b) => ['Arriving soon', 'Approaching', 'ETA unknown'].includes(boarding(b, now)))
    .sort(
      (a, b) =>
        (target(a).etaMinutes ?? Infinity) - (target(b).etaMinutes ?? Infinity) ||
        target(a).distanceKm - target(b).distanceKm,
    )
}
