import { useEffect } from 'react'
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

import { Preview, PreviewOffice } from '../Preview'
import Services from '../Services'
function Layout() {
  const { loading, failed, refresh } = useBus()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const independent = ['/profile', '/settings'].includes(pathname)
  return (
    <div className="shell min-h-screen bg-slate-100 text-slate-900 pb-24 wrap-anywhere">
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
          <p className="skeleton" role="status">
            Loading transport data…
          </p>
        ) : null}
      </main>
    </div>
  )
}

export default function AppRoutes() {
  const Provider = location.pathname.startsWith('/preview/') ? Preview : BusProvider
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <Provider>
              <Layout />
            </Provider>
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/tracking" element={<LiveTracking />} />
        <Route path="/route" element={<RouteDetails />} />
        <Route path="/notifications" element={<Notifications />} />
        {['pass', 'fees', 'complaints'].map((page) => (
          <Route key={page} path={'/' + page} element={<Services page={page} />} />
        ))}
        {Provider === Preview && <Route path="/office" element={<PreviewOffice />} />}
        <Route path="/profile" element={<Profile />} />
        {Provider !== Preview && <Route path="/settings" element={<Settings />} />}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
