function BusDetails() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">


      <h2 className="text-xl font-bold text-gray-800 mb-5">
        🚌 Bus Details
      </h2>



      <div className="space-y-4">


        <div className="flex justify-between">

          <span className="text-gray-500">
            Bus Number
          </span>

          <span className="font-semibold">
            SRGEC-12
          </span>

        </div>



        <div className="flex justify-between">

          <span className="text-gray-500">
            Route
          </span>

          <span className="font-semibold">
            Machilipatnam → SRGEC
          </span>

        </div>




        <div className="flex justify-between">

          <span className="text-gray-500">
            Driver
          </span>

          <span className="font-semibold">
            Ramesh Kumar
          </span>

        </div>




        <div className="flex justify-between">

          <span className="text-gray-500">
            Current Status
          </span>

          <span className="text-green-600 font-semibold">
            🟢 Active
          </span>

        </div>



      </div>


    </div>
  );
}


export default BusDetails;