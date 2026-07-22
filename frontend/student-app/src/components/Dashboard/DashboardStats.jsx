import { Clock3, MapPinned, Armchair } from "lucide-react";
import { motion } from "framer-motion";

function DashboardStats() {
  const stats = [
    {
      title: "ETA",
      value: "8 min",
      icon: Clock3,
      color: "text-blue-600",
      bg: "bg-blue-100",
    },
    {
      title: "Next Stop",
      value: "Gudlavalleru",
      icon: MapPinned,
      color: "text-green-600",
      bg: "bg-green-100",
    },
    {
      title: "Seats",
      value: "38 / 40",
      icon: Armchair,
      color: "text-orange-600",
      bg: "bg-orange-100",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

      {stats.map((item, index) => {
        const Icon = item.icon;

        return (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.2 + index * 0.1,
              duration: 0.4,
            }}
            whileHover={{
              scale: 1.03,
            }}
            className="bg-white rounded-3xl shadow-lg p-6"
          >
            <div className="flex justify-between items-center">

              <div>

                <p className="text-gray-500 text-sm">
                  {item.title}
                </p>

                <h2 className="text-2xl font-bold text-gray-800 mt-2">
                  {item.value}
                </h2>

              </div>

              <div
                className={`${item.bg} p-4 rounded-2xl`}
              >
                <Icon
                  className={item.color}
                  size={28}
                />
              </div>

            </div>

          </motion.div>
        );
      })}

    </div>
  );
}

export default DashboardStats;