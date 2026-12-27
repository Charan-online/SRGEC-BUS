import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import ProtectedRoute from '../components/ProtectedRoute/ProtectedRoute'
import Navbar from '../components/Navbar/Navbar'
import { BusProvider } from '../context/BusContext'
import { useBus } from '../hooks/useBus'
import Login from '../pages/Login/Login'
import Dashboard from '../pages/Dashboard/Dashboard'
import LiveTracking from '../pages/LiveTracking/LiveTracking'
import RouteDetails from '../pages/RouteDetails/RouteDetails'
import Notifications from '../pages/Notifications/Notifications'
import Profile from '../pages/Profile/Profile'
import Settings from '../pages/Settings/Settings'

function Layout() {
  const { loading, failed, refresh } = useBus()
  const { pathname } = useLocation()
  const independent = ['/profile', '/settings'].includes(pathname)
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-24 wrap-anywhere">
      <a href="#content" className="skip">
        Skip navigation
      </a>
      <Navbar />
      <main id="content" tabIndex={-1} className="max-w-6xl mx-auto px-4 py-4 space-y-4">
        {failed && (
          <div role="alert" className="panel text-amber-900">
            Current transport data unavailable. Retrying automatically.{' '}
            <button className="underline" onClick={refresh}>
              Retry now
            </button>{' '}
            <a href="/offline.html" className="underline">
              Saved routes
            </a>
          </div>
        )}
        {independent || (!loading && !failed) ? (
          <Outlet />
        ) : loading ? (
          <p role="status">Loading transport data…</p>
        ) : null}
      </main>
    </div>
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <BusProvider>
              <Layout />
            </BusProvider>
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/tracking" element={<LiveTracking />} />
        <Route path="/route" element={<RouteDetails />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
