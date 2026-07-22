function ArrivalCard() {
  return (
    <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-bold mb-5">
        ⏱️ Estimated Arrival
      </h2>


      <div className="space-y-4">


        <div className="flex justify-between">

          <span className="text-blue-100">
            Next Stop
          </span>

          <span className="font-semibold">
            Pedana
          </span>

        </div>



        <div className="flex justify-between">

          <span className="text-blue-100">
            Arrival Time
          </span>

          <span className="font-semibold">
            8 Minutes
          </span>

        </div>



        <div className="flex justify-between">

          <span className="text-blue-100">
            Distance
          </span>

          <span className="font-semibold">
            5.6 km
          </span>

        </div>


      </div>


    </div>
  );
}

export default ArrivalCard;