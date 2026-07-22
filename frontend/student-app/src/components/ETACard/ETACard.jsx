function ETACard() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-semibold text-gray-800">
        ⏱️ Estimated Arrival
      </h2>

      <div className="mt-6 text-center">

        <p className="text-gray-500 text-sm">
          Next Bus Arrival
        </p>

        <h1 className="text-5xl font-bold text-blue-600 mt-2">
          12
        </h1>

        <p className="text-lg text-gray-700">
          minutes
        </p>

      </div>

      <div className="mt-6 border-t pt-4 space-y-2">

        <div className="flex justify-between">
          <span className="text-gray-500">
            Current Stop
          </span>

          <span className="font-semibold">
            Bus Stop 5
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">
            Next Stop
          </span>

          <span className="font-semibold">
            Gudlavalleru
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-500">
            Distance
          </span>

          <span className="font-semibold">
            4.8 km
          </span>
        </div>

      </div>

    </div>
  );
}

export default ETACard;