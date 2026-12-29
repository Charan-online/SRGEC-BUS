import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useBus } from '../../hooks/useBus'
import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import DashboardStats from '../../components/Dashboard/DashboardStats'
import MapPreview from '../../components/MapPreview/MapPreview'
import RouteStops from '../../components/RouteStops/RouteStops'
export default function LiveTracking() {
  const { unavailableTrip, bus } = useBus(),
    [height, set] = useState(215)
  if (unavailableTrip)
    return (
      <section className="panel">
        <h1>Trip unavailable</h1>
        <p>This journey has ended or is no longer available to you.</p>
        <Link className="cta" to="/tracking" replace>
          View available buses
        </Link>
      </section>
    )
  return (
    <>
      <h1>Bus tracking</h1>
      {bus?.location ? (
        <div className="tracking">
          <MapPreview />
          <div className="sheet" style={{ height }}>
            <input
              aria-label="Stop list height"
              type="range"
              min="130"
              max="450"
              value={height}
              onChange={(e) => set(Number(e.target.value))}
              onPointerDown={(e) => {
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  set(
                    Math.max(
                      130,
                      Math.min(
                        450,
                        e.currentTarget.closest('.tracking').getBoundingClientRect().bottom - e.clientY,
                      ),
                    ),
                  )
              }}
            />
            <RouteStops />
          </div>
        </div>
      ) : (
        <p role="status" className="panel">
          Live location unavailable. Check the latest announcements or try again later.
        </p>
      )}
      <AvailableBuses />
      <DashboardStats />
      {!bus?.location && <RouteStops />}
    </>
  )
}
