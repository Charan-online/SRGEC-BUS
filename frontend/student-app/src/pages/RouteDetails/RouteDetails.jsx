import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import DashboardStats from '../../components/Dashboard/DashboardStats'
import RouteStops from '../../components/RouteStops/RouteStops'
import { Link } from 'react-router-dom'
export default function RouteDetails() {
  return (
    <>
      <h1>My route</h1>
      <AvailableBuses />
      <DashboardStats />
      <RouteStops />
      <Link className="text-blue-700 underline" to="/tracking">
        Open tracking
      </Link>
    </>
  )
}
