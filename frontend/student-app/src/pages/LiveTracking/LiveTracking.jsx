import { Link } from 'react-router-dom'
import { useBus } from '../../hooks/useBus'
import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import DashboardStats from '../../components/Dashboard/DashboardStats'
import MapPreview from '../../components/MapPreview/MapPreview'
import RouteStops from '../../components/RouteStops/RouteStops'
export default function LiveTracking() {
  const { unavailableTrip } = useBus()
  if (unavailableTrip)
    return (
      <section className="panel space-y-3">
        <h1>Trip unavailable</h1>
        <p>This journey has ended or is no longer available to you.</p>
        <Link className="block underline text-blue-800" to="/tracking" replace>
          View available buses
        </Link>
      </section>
    )
  return (
    <>
      <h1>Bus tracking</h1>
      <AvailableBuses />
      <DashboardStats />
      <MapPreview />
      <RouteStops />
    </>
  )
}
