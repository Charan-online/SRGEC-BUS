import WelcomeCard from '../../components/Dashboard/WelcomeCard'
import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import DashboardStats from '../../components/Dashboard/DashboardStats'
import QuickActions from '../../components/Dashboard/QuickActions'
import MapPreview from '../../components/MapPreview/MapPreview'
import Notifications from '../Notifications/Notifications'
export default function Dashboard(){
  return <><WelcomeCard /><AvailableBuses /><DashboardStats /><MapPreview /><QuickActions /><Notifications limit={3} /></>
}
