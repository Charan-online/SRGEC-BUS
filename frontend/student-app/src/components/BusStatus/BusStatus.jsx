function BusStatus() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-bold text-gray-800 mb-6">
        🚌 Bus Status
      </h2>

      <div className="space-y-4">

        <div className="flex justify-between">
          <span className="text-gray-500">Bus Number</span>
          <span className="font-semibold">SRGEC-12</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">Current Status</span>
          <span className="text-green-600 font-semibold">
            🟢 Running
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">Speed</span>
          <span className="font-semibold">42 km/h</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">Last Updated</span>
          <span className="font-semibold">Just Now</span>
        </div>

      </div>

    </div>
  );
}

export default BusStatus;