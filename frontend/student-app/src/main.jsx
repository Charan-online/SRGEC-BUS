import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import AppRoutes from './routes/AppRoutes'
import { AuthProvider } from './context/AuthContext'
import '@fontsource-variable/inter'
import './index.css'
import './design.css'
import { PreviewAuth } from './Preview'
document.documentElement.dataset.theme = localStorage.getItem('bt-theme') || 'light'
const preview = location.pathname.startsWith('/preview/')

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={preview ? '/preview' : '/'}>
      {preview ? (
        <PreviewAuth>
          <AppRoutes />
        </PreviewAuth>
      ) : (
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      )}
    </BrowserRouter>
  </React.StrictMode>,
)

if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Offline view unavailable'))
