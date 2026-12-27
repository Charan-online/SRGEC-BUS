import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import Tracker from './Tracker'
import AppRoutes from './routes/AppRoutes'
import { AuthProvider } from './context/AuthContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/^\/tracker\/?$/.test(location.pathname) ? (
      <Tracker />
    ) : (
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    )}
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && !location.pathname.startsWith('/tracker'))
  navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Offline view unavailable'))
