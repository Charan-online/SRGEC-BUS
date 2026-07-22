import { Bus, MapPin, Bell, TriangleAlert } from "lucide-react";
import { motion } from "framer-motion";

function RecentActivity() {
  const activities = [
    {
      id: 1,
      icon: Bus,
      title: "Bus Started",
      message: "SRGEC-12 departed from Machilipatnam.",
      time: "5 mins ago",
      color: "bg-green-100 text-green-600",
    },
    {
      id: 2,
      icon: MapPin,
      title: "Reached Pedana",
      message: "Bus has reached Pedana bus stop.",
      time: "15 mins ago",
      color: "bg-blue-100 text-blue-600",
    },
    {
      id: 3,
      icon: TriangleAlert,
      title: "Traffic Alert",
      message: "Minor delay due to traffic congestion.",
      time: "20 mins ago",
      color: "bg-yellow-100 text-yellow-600",
    },
    {
      id: 4,
      icon: Bell,
      title: "College Notice",
      message: "Evening buses leave campus at 4:30 PM.",
      time: "Yesterday",
      color: "bg-purple-100 text-purple-600",
    },
  ];

  return (
    <div className="bg-white rounded-3xl shadow-lg p-6">
      <h2 className="text-xl font-bold text-gray-800 mb-6">
        Recent Activity
      </h2>

      <div className="space-y-5">
        {activities.map((activity, index) => {
          const Icon = activity.icon;

          return (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: -25 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                delay: index * 0.1,
                duration: 0.4,
              }}
              className="flex items-start gap-4 border-b last:border-none pb-4"
            >
              <div className={`${activity.color} p-3 rounded-xl`}>
                <Icon size={22} />
              </div>

              <div className="flex-1">
                <h3 className="font-semibold text-gray-800">
                  {activity.title}
                </h3>

                <p className="text-gray-500 text-sm mt-1">
                  {activity.message}
                </p>
              </div>

              <span className="text-xs text-gray-400 whitespace-nowrap">
                {activity.time}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default RecentActivity;