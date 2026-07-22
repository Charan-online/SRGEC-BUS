import { useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import RouteInfo from "../../components/RouteInfo/RouteInfo";
import RouteTimeline from "../../components/RouteTimeline/RouteTimeline";
import ArrivalCard from "../../components/ArrivalCard/ArrivalCard";


function RouteDetails() {

  const navigate = useNavigate();


  return (

    <div className="min-h-screen bg-gray-100 pb-20">


      <Navbar />


      <main className="max-w-7xl mx-auto p-6">


        <h1 className="text-3xl font-bold text-gray-800">
          🛣️ My Bus Route
        </h1>


        <p className="text-gray-500 mt-2 mb-6">
          View your assigned route details.
        </p>



        <div className="grid lg:grid-cols-3 gap-6">


          <div className="space-y-6">

            <RouteInfo />

            <ArrivalCard />

          </div>



          <div className="lg:col-span-2">

            <RouteTimeline />

          </div>


        </div>




        <button

          onClick={() => navigate("/tracking")}

          className="mt-8 bg-blue-600 text-white px-8 py-3 rounded-xl"

        >

          📍 Open Live Tracking

        </button>


      </main>


      <BottomNavigation />


    </div>

  );
}


export default RouteDetails;