import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bell, BusFront, House, MapPin, Settings, UserRound } from 'lucide-react'
import useAuth from '../../hooks/UseAuth'

const destinations = [
  ['Home', '/dashboard', House],
  ['Track', '/tracking', MapPin],
  ['Alerts', '/notifications', Bell],
  ['Profile', '/profile', UserRound],
  ['Settings', '/settings', Settings],
]

export default function Navbar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <header className="bg-[#10294f] text-white">
      <div className="mx-auto max-w-6xl flex flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/dashboard" className="flex items-center gap-3 mr-auto">
          <BusFront size={30} aria-hidden="true" />
          <div className="border-l border-blue-300 pl-3">
            <strong>SRGEC Transport</strong>
            <div className="text-sm text-blue-100">
              {new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' })}
            </div>
          </div>
        </Link>
        {user.role === 'admin' && (
          <a className="underline" href="/admin/">
            Transport office
          </a>
        )}
        <nav aria-label="Primary" className="destinations">
          {destinations.map(([name, path, Icon]) => (
            <button
              key={path}
              aria-current={pathname === path ? 'page' : undefined}
              onClick={() => navigate(path)}
            >
              <Icon size={21} aria-hidden="true" />
              {name}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}
