import {
  Bus,
  User,
  Gauge,
  MapPin,
  CircleDot,
} from "lucide-react";

import { motion } from "framer-motion";

function BusStatusCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.5 }}
      className="bg-white rounded-3xl shadow-lg p-6"
    >
      {/* Header */}
      <div className="flex justify-between items-center">

        <div className="flex items-center gap-3">

          <div className="bg-blue-100 p-3 rounded-2xl">

            <Bus className="text-blue-600" size={28} />

          </div>

          <div>

            <h2 className="text-xl font-bold text-gray-800">
              SRGEC-12
            </h2>

            <p className="text-gray-500 text-sm">
              College Bus
            </p>

          </div>

        </div>

        <div className="flex items-center gap-2 bg-green-100 px-3 py-2 rounded-full">

          <CircleDot
            size={12}
            className="text-green-600 fill-green-600"
          />

          <span className="text-green-700 font-semibold text-sm">
            LIVE
          </span>

        </div>

      </div>

      {/* Divider */}
      <div className="border-t my-6"></div>

      {/* Details */}
      <div className="space-y-5">

        <div className="flex items-center gap-3">

          <User className="text-blue-600" size={20} />

          <div>

            <p className="text-gray-500 text-sm">
              Driver
            </p>

            <p className="font-semibold text-gray-800">
              Ramesh Kumar
            </p>

          </div>

        </div>

        <div className="flex items-center gap-3">

          <MapPin className="text-red-500" size={20} />

          <div>

            <p className="text-gray-500 text-sm">
              Current Location
            </p>

            <p className="font-semibold text-gray-800">
              Pedana
            </p>

          </div>

        </div>

        <div className="flex items-center gap-3">

          <Gauge className="text-orange-500" size={20} />

          <div>

            <p className="text-gray-500 text-sm">
              Speed
            </p>

            <p className="font-semibold text-gray-800">
              42 km/h
            </p>

          </div>

        </div>

      </div>

      {/* Footer */}
      <div className="mt-8">

        <div className="flex justify-between text-sm mb-2">

          <span className="text-gray-500">
            Journey Progress
          </span>

          <span className="font-semibold text-blue-600">
            68%
          </span>

        </div>

        <div className="w-full bg-gray-200 rounded-full h-3">

          <div
            className="bg-blue-600 h-3 rounded-full"
            style={{ width: "68%" }}
          ></div>

        </div>

      </div>

    </motion.div>
  );
}

export default BusStatusCard;