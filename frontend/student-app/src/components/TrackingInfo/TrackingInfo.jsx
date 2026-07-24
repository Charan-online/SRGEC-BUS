import {
  Bus,
  Gauge,
  Clock3,
  CheckCircle2,
} from "lucide-react";

function TrackingInfo({ speed, eta, busNumber }) {
  return (
    <div className="bg-white rounded-3xl shadow-xl p-6">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">

        <div className="flex items-center gap-3">
          <div className="bg-blue-100 p-3 rounded-2xl">
            <Bus className="text-blue-600" size={28} />
          </div>

          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              {busNumber}
            </h2>

            <p className="text-gray-500">
              Live Bus Tracking
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-green-100 text-green-700 px-4 py-2 rounded-full font-semibold">
          <CheckCircle2 size={18} />
          LIVE
        </div>

      </div>

      {/* Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* Speed */}
        <div className="bg-blue-50 rounded-2xl p-5">

          <div className="flex items-center gap-3 mb-2">
            <Gauge className="text-blue-600" size={24} />

            <h3 className="text-lg font-semibold text-gray-700">
              Current Speed
            </h3>
          </div>

          <p className="text-3xl font-bold text-blue-700">
            {speed} km/h
          </p>

        </div>

        {/* ETA */}
        <div className="bg-green-50 rounded-2xl p-5">

          <div className="flex items-center gap-3 mb-2">
            <Clock3 className="text-green-600" size={24} />

            <h3 className="text-lg font-semibold text-gray-700">
              Estimated Arrival
            </h3>
          </div>

          <p className="text-3xl font-bold text-green-700">
            {eta} min
          </p>

        </div>

      </div>

    </div>
  );
}

export default TrackingInfo;