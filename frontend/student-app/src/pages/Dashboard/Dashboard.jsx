import WelcomeCard from '../../components/Dashboard/WelcomeCard'
import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import DashboardStats from '../../components/Dashboard/DashboardStats'
import QuickActions from '../../components/Dashboard/QuickActions'
import MapPreview from '../../components/MapPreview/MapPreview'
import Notifications from '../Notifications/Notifications'
export default function Dashboard() {
  return (
    <>
      <WelcomeCard />
      <div className="grid items-start lg:grid-cols-[2fr_3fr] gap-4">
        <div className="min-w-0 space-y-4">
          <AvailableBuses />
          <DashboardStats />
        </div>
        <div className="min-w-0 space-y-4">
          <QuickActions />
          <MapPreview />
        </div>
      </div>
      <Notifications limit={3} />
    </>
  )
}
