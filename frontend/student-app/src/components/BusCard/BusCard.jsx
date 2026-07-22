function BusCard() {

  return (

    <div className="bg-white rounded-2xl shadow-md p-6">


      <h2 className="text-xl font-semibold text-gray-800">

        🚌 My Bus

      </h2>



      <div className="mt-5 space-y-3">


        <p className="text-gray-600">

          <span className="font-semibold">
            Bus Number:
          </span>

          SRGEC-12

        </p>



        <p className="text-gray-600">

          <span className="font-semibold">
            Route:
          </span>

          Machilipatnam → Gudlavalleru

        </p>




        <p className="text-gray-600">

          <span className="font-semibold">
            Driver:
          </span>

          Assigned Driver

        </p>





        <p className="text-green-600 font-semibold">

          🟢 Bus is Running

        </p>



      </div>



    </div>

  );

}


export default BusCard;