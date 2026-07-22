function TrackingInfo() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-bold text-gray-800 mb-6">
        📍 Tracking Details
      </h2>

      <div className="space-y-4">

        <div className="flex justify-between">
          <span className="text-gray-500">Current Stop</span>
          <span className="font-semibold">
            Bus Stop 5
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">Next Stop</span>
          <span className="font-semibold">
            Gudlavalleru
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">ETA</span>
          <span className="text-blue-600 font-semibold">
            12 Minutes
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">Distance</span>
          <span className="font-semibold">
            4.8 km
          </span>
        </div>

      </div>

    </div>
  );
}

export default TrackingInfo;