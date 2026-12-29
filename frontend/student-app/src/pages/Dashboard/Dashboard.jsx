import { Link, useNavigate } from 'react-router-dom'
import { MapPin, Route, IdCard, Wallet, MessageSquare, BusFront, ArrowRight } from 'lucide-react'
import useAuth from '../../hooks/UseAuth'
import { useBus } from '../../hooks/useBus'
import { Status, Contact } from '../../Kit'
import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import MapPreview from '../../components/MapPreview/MapPreview'
import Notifications from '../Notifications/Notifications'
export default function Dashboard() {
  const { user } = useAuth(),
    { bus, buses } = useBus(),
    go = useNavigate()
  const stop = bus?.stops.find((s) => s.name === bus.stop)
  return (
    <>
      <div className="row">
        <h1>Welcome back, {user.name}</h1>
        <small className="wide">{new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })}</small>
      </div>
      <div className="hero">
        <div className="ticket">
          <div className="row">
            <h2>
              <BusFront /> Your Bus
            </h2>
            {bus && <Status label={bus.label || bus.status} />}
          </div>
          {bus ? (
            <>
              <div className="journey">
                <b>{bus.id}</b>
                <div>
                  <strong>
                    {bus.stops[0].name} → {bus.stops.at(-1).name}
                  </strong>
                  <p>
                    Route {bus.routeId} · {bus.stop || 'No assigned stop'}
                  </p>
                </div>
              </div>
              <div className="row">
                <div>
                  <small>Estimated arrival</small>
                  <h2>
                    {stop?.observedAt
                      ? 'Reached'
                      : bus.location && stop?.etaMinutes != null && bus.stops.indexOf(stop) > bus.reached
                        ? stop.etaMinutes + ' min'
                        : 'Unavailable'}
                  </h2>
                </div>
                <button className="cta" onClick={() => go('/tracking')}>
                  Track Bus <ArrowRight size={18} />
                </button>
              </div>
            </>
          ) : (
            <p>No assigned bus yet. Contact the office to confirm your route.</p>
          )}
          <Contact />
        </div>
      </div>
      <div className="overview">
        <section>
          <h2>Quick actions</h2>
          <div className="quick">
            {[
              ['Track Bus', 'tracking', MapPin],
              ['View Routes', 'route', Route],
              ['Bus Pass', 'pass', IdCard],
              ['Fee Payment', 'fees', Wallet],
              ['Raise Complaint', 'complaints', MessageSquare],
            ].map(([name, path, I]) => (
              <Link key={path} to={'/' + path}>
                <I />
                {name}
              </Link>
            ))}
          </div>
        </section>
        <Notifications limit={3} />
      </div>
      {buses.length > 1 && <AvailableBuses />}
      <MapPreview />
    </>
  )
}
