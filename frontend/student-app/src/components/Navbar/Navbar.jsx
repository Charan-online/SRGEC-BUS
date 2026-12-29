import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  House,
  MapPin,
  UserRound,
  Route,
  IdCard,
  Wallet,
  MessageSquare,
  LayoutDashboard,
} from 'lucide-react'
import useAuth from '../../hooks/UseAuth'
import { Brand, Theme } from '../../Kit'
export default function Navbar() {
  const { user, preview } = useAuth(),
    { pathname } = useLocation(),
    go = useNavigate()
  const items = [
    ['Home', 'dashboard', House, 'హోమ్'],
    ['Track', 'tracking', MapPin, 'ట్రాక్'],
    ['Routes', 'route', Route, 'మార్గాలు'],
    ['Pass', 'pass', IdCard, 'పాస్'],
    ['Profile', 'profile', UserRound, 'ప్రొఫైల్'],
    ['Fees', 'fees', Wallet, 'ఫీజులు'],
    ['Complaints', 'complaints', MessageSquare, 'ఫిర్యాదులు'],
    ['Announcements', 'notifications', Bell, 'ప్రకటనలు'],
  ]
  if (preview && user.role === 'Admin') items.unshift(['Office', 'office', LayoutDashboard, 'ఆఫీస్'])
  return (
    <>
      <aside className="rail">
        <Brand />
        <nav aria-label="Primary" className="destinations">
          {items.map(([name, path, I, te]) => (
            <button
              key={path}
              className={['fees', 'complaints', 'notifications', 'office'].includes(path) ? 'wide' : ''}
              aria-current={pathname === '/' + path ? 'page' : undefined}
              onClick={() => go('/' + path)}
            >
              <I size={20} />
              {localStorage.getItem('bt-lang') === 'te' ? te : name}
            </button>
          ))}
        </nav>
      </aside>
      <header className="top">
        <div>
          <Brand />
          <small>Seshadri Rao Gudlavalleru Engineering College</small>
        </div>
        {user.role === 'admin' && <a href="/admin/">Office</a>}
        {preview && user.role === 'Admin' && <Link to="/office">Office</Link>}
        <Theme />
        <button className="icon" aria-label="Alerts" onClick={() => go('/notifications')}>
          <Bell size={21} />
        </button>
        <Link to="/profile" className="avatar" aria-label="Account profile">
          {user.name[0]}
        </Link>
      </header>
      {preview && (
        <div className="sample">
          Demo · Sample data <a href="/">Exit demo</a>
        </div>
      )}
    </>
  )
}
