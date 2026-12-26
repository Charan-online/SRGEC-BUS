import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import Tracker from './Tracker'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>{/^\/tracker\/?$/.test(location.pathname) ? <Tracker/> : <BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>}</React.StrictMode>
)
