import { Bell, BusFront, Route, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const actions = [
  ['Track Bus', '/tracking', BusFront],
  ['My Route', '/route', Route],
  ['Alerts', '/notifications', Bell],
  ['Profile', '/profile', UserRound],
]

export default function QuickActions() {
  const navigate = useNavigate()
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {actions.map(([title, path, Icon]) => (
        <button
          type="button"
          key={path}
          onClick={() => navigate(path)}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white p-3 font-semibold text-blue-800 hover:bg-blue-50 first:bg-blue-700 first:text-white"
        >
          <Icon size={20} aria-hidden="true" />
          {title}
        </button>
      ))}
    </nav>
  )
}
