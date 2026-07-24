import { useEffect, useMemo, useState } from "react";

import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import TrackingInfo from "../../components/TrackingInfo/TrackingInfo";
import LiveMap from "../../components/LiveMap/LiveMap";
import RouteStops from "../../components/RouteStops/RouteStops";

import { busRoute } from "../../data/busRoute";

function LiveTracking() {
  const [routeIndex, setRouteIndex] = useState(0);

  // Simulate live bus movement
  useEffect(() => {
    const interval = setInterval(() => {
      setRouteIndex((prev) =>
        prev === busRoute.length - 1 ? 0 : prev + 1
      );
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  // Current bus location
  const busLocation = busRoute[routeIndex];

  // Route travelled
  const travelledRoute = useMemo(() => {
    return busRoute.slice(0, routeIndex + 1);
  }, [routeIndex]);

  // Dynamic Progress
  const progress = Math.round(
    ((routeIndex + 1) / busRoute.length) * 100
  );

  // Dummy live values (we'll replace these with backend data later)
  const speed = 35 + routeIndex * 2;
  const eta = Math.max(1, 10 - routeIndex);

  return (
    <div className="min-h-screen bg-slate-100 pb-24">

      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">

        <TrackingInfo
          speed={speed}
          eta={eta}
          busNumber="SRGEC-12"
        />

        <LiveMap
          busLocation={busLocation}
          travelledRoute={travelledRoute}
        />

        {/* Journey Progress */}

        <div className="bg-white rounded-3xl shadow-lg p-6">

          <div className="flex justify-between items-center mb-3">

            <span className="text-lg font-semibold text-gray-800">
              Journey Progress
            </span>

            <span className="text-blue-600 font-bold text-lg">
              {progress}%
            </span>

          </div>

          <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">

            <div
              className="bg-blue-600 h-4 rounded-full transition-all duration-700"
              style={{
                width: `${progress}%`,
              }}
            ></div>

          </div>

          <div className="flex justify-between mt-4 text-sm text-gray-500">

            <span>📍 Machilipatnam</span>

            <span>🏫 SRGEC College</span>

          </div>

        </div>

        <RouteStops currentStop={routeIndex} />

      </main>

      <BottomNavigation />

    </div>
  );
}

export default LiveTracking;