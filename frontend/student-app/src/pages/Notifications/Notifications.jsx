import { Link } from 'react-router-dom'
import { useBus } from '../../hooks/useBus'
export default function Notifications({ limit = 50 }) {
  const { notices } = useBus()
  return (
    <section className="panel">
      <div className="flex justify-between">
        <h2>Transport alerts</h2>
        {notices.length > limit && (
          <Link className="text-blue-700" to="/notifications">
            View all
          </Link>
        )}
      </div>
      {!notices.length && <p className="mt-4">No announcements yet.</p>}
      {notices.slice(0, limit).map((n) => (
        <article key={n.id} className="mt-4 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">
            {n.bus || 'All buses'} · {new Date(n.at).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{n.message}</p>
        </article>
      ))}
    </section>
  )
}
