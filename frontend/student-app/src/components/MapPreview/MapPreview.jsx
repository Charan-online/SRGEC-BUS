function MapPreview() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-semibold text-gray-800">
        🗺️ Live Map
      </h2>

      <div className="mt-5 h-64 rounded-xl bg-gradient-to-br from-blue-100 to-green-100 flex items-center justify-center border-2 border-dashed border-blue-300">

        <div className="text-center">

          <div className="text-5xl">
            📍🚌
          </div>

          <p className="mt-4 text-gray-600 font-medium">
            Google Maps will appear here
          </p>

          <p className="text-sm text-gray-500 mt-2">
            Live GPS Tracking Coming Soon
          </p>

        </div>

      </div>

    </div>
  );
}

export default MapPreview;