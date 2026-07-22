import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import BusStatus from "../../components/BusStatus/BusStatus";
import TrackingInfo from "../../components/TrackingInfo/TrackingInfo";
import MapContainer from "../../components/MapContainer/MapContainer";


function LiveTracking() {


  return (

    <div className="min-h-screen bg-gray-100 pb-20">


      <Navbar />



      <main className="max-w-7xl mx-auto p-6">


        <h1 className="text-3xl font-bold text-gray-800">
          🚌 Live Bus Tracking
        </h1>


        <p className="text-gray-500 mt-2 mb-8">
          Monitor your bus location and arrival time.
        </p>



        <div className="grid lg:grid-cols-3 gap-6">


          <div className="space-y-6">

            <BusStatus />

            <TrackingInfo />

          </div>



          <div className="lg:col-span-2">

            <MapContainer />

          </div>


        </div>


      </main>



      <BottomNavigation />


    </div>

  );
}


export default LiveTracking;