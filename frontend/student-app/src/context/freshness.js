export function expireLocations(data, elapsed) {
  let next = Infinity
  const now = data.now + elapsed
  const buses = data.buses.map((bus) => {
    const seatsRemaining = bus.countedAt + 300000 - now
    if (bus.countedAt && seatsRemaining > 0) next = Math.min(next, seatsRemaining)
    if (!bus.location) return bus
    const ttl = bus.remainingMs - elapsed
    if (ttl > 0) {
      next = Math.min(next, ttl)
      return bus
    }
    return {
      ...bus,
      status: 'Offline',
      location: null,
      remainingMs: 0,
      stops: bus.stops.map((stop) => ({
        name: stop.name,
        lat: stop.lat,
        lng: stop.lng,
        ...(stop.observedAt && { observedAt: stop.observedAt }),
      })),
    }
  })
  return { snapshot: { ...data, buses, now }, next }
}
