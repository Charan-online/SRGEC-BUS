import { useBus } from '../../hooks/useBus'
export default function RouteStops() {
  const { bus } = useBus()
  if (!bus) return null
  return (
    <section className="panel">
      <h2>Route stops</h2>
      <ol className="divide-y divide-slate-200">
        {bus.stops.map((stop, i) => (
          <li className="flex justify-between py-4 gap-4" key={stop.name}>
            <span>
              {i + 1}. {stop.name}{' '}
              {bus.stop === stop.name && <strong className="text-blue-700"> · Your stop</strong>}
            </span>
            <span className="text-right text-slate-600">
              {stop.observedAt
                ? 'Reached'
                : bus.reached != null && i <= bus.reached
                  ? 'Unconfirmed'
                  : stop.etaMinutes != null
                    ? 'About ' + stop.etaMinutes + ' min'
                    : '—'}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
