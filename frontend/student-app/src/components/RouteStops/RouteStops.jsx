import { CheckCircle2, Circle, MapPin } from "lucide-react";

function RouteStops() {
  const stops = [
    {
      name: "Machilipatnam",
      status: "completed",
    },
    {
      name: "Pedana",
      status: "completed",
    },
    {
      name: "Gudlavalleru",
      status: "current",
    },
    {
      name: "SRGEC College",
      status: "upcoming",
    },
  ];

  return (
    <div className="bg-white rounded-3xl shadow-lg p-6">

      <div className="flex items-center gap-2 mb-6">
        <MapPin className="text-blue-600" size={24} />
        <h2 className="text-2xl font-bold text-gray-800">
          Route Stops
        </h2>
      </div>

      <div className="space-y-5">

        {stops.map((stop, index) => (
          <div key={index} className="flex items-start gap-4">

            <div className="flex flex-col items-center">

              {stop.status === "completed" && (
                <CheckCircle2
                  className="text-green-500"
                  size={24}
                />
              )}

              {stop.status === "current" && (
                <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center animate-pulse">
                  <div className="w-2 h-2 bg-white rounded-full"></div>
                </div>
              )}

              {stop.status === "upcoming" && (
                <Circle
                  className="text-gray-400"
                  size={22}
                />
              )}

              {index !== stops.length - 1 && (
                <div className="w-1 h-10 bg-gray-300 mt-1 rounded-full"></div>
              )}
            </div>

            <div>

              <h3 className="font-semibold text-lg">
                {stop.name}
              </h3>

              <p className="text-gray-500">

                {stop.status === "completed" &&
                  "Bus has already crossed this stop."}

                {stop.status === "current" &&
                  "Bus is currently approaching this stop."}

                {stop.status === "upcoming" &&
                  "Bus will arrive here next."}

              </p>

            </div>

          </div>
        ))}

      </div>

    </div>
  );
}

export default RouteStops;