function MapContainer() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-bold text-gray-800 mb-6">
        🗺️ Live Map
      </h2>

      <div className="h-[450px] rounded-xl bg-gradient-to-br from-blue-100 to-green-100 border-2 border-dashed border-blue-300 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl">
            🚌📍
          </div>

          <h3 className="text-xl font-semibold mt-4">
            Google Maps Integration
          </h3>

          <p className="text-gray-500 mt-2">
            Live bus location will appear here.
          </p>

        </div>

      </div>

    </div>
  );
}

export default MapContainer;