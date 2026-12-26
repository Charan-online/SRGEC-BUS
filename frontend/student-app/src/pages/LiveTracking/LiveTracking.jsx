import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import DashboardStats from '../../components/Dashboard/DashboardStats'
import MapPreview from '../../components/MapPreview/MapPreview'
import RouteStops from '../../components/RouteStops/RouteStops'
export default function LiveTracking(){
  return <><h1>Bus tracking</h1><AvailableBuses /><DashboardStats /><MapPreview /><RouteStops /></>
}
