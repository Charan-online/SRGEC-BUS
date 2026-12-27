import { useBus } from '../../hooks/useBus'
export default function DashboardStats() {
  const { bus } = useBus()
  if (!bus?.location) return null
  const index = bus.stop ? bus.stops.findIndex((s) => s.name === bus.stop) : bus.stops.length - 1
  const target = bus.stops[index]
  const eta = target.observedAt
    ? 'Reached'
    : index <= bus.reached
      ? 'Unconfirmed'
      : target.etaMinutes == null
        ? 'Unavailable'
        : target.etaMinutes + ' min'
  return (
    <section className="panel">
      <dl className="grid gap-2 sm:grid-cols-3">
        {[
          [target.name + ' · ETA', eta],
          [
            'Speed',
            bus.location.speed == null ? 'Unavailable' : Math.round(bus.location.speed) + ' km/h',
          ],
          ['Stops reached', bus.stops.filter((s) => s.observedAt).length + ' / ' + bus.stops.length],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-center justify-between gap-1 sm:block">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-lg sm:text-2xl font-bold text-blue-700">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-slate-600">
        Estimates use past journeys or recent speeds and approximate distances. Traffic and waiting time
        may affect arrival.
      </p>
    </section>
  )
}
