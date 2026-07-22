function RouteTimeline() {

  const stops = [
    "Machilipatnam",
    "Pedana",
    "Gudlavalleru",
    "SRGEC Campus"
  ];

  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <h2 className="text-xl font-bold text-gray-800 mb-6">
        📍 Route Stops
      </h2>


      <div className="space-y-6">

        {stops.map((stop, index) => (

          <div 
            key={index}
            className="flex items-center"
          >

            <div className="flex flex-col items-center">

              <div className="w-5 h-5 bg-blue-600 rounded-full"></div>

              {index !== stops.length - 1 && (
                <div className="h-10 w-1 bg-blue-200"></div>
              )}

            </div>


            <div className="ml-5">

              <h3 className="font-semibold text-gray-800">
                {stop}
              </h3>

              <p className="text-sm text-gray-500">
                {index === 0
                  ? "Starting Point"
                  : index === stops.length - 1
                  ? "Destination"
                  : "Upcoming Stop"}
              </p>

            </div>


          </div>

        ))}

      </div>

    </div>
  );
}

export default RouteTimeline;