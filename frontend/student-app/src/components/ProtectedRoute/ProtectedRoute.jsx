import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/UseAuth'

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth()

  const { pathname, search } = useLocation()
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/"
        state={{ reminder: pathname === '/tracking' && search ? search : null }}
        replace
      />
    )
  }

  return children
}

export default ProtectedRoute
