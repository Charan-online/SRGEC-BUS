import { Bus, Route, Bell, User } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

function QuickActions() {
  const navigate = useNavigate();

  const actions = [
    {
      title: "Track Bus",
      icon: Bus,
      color: "bg-blue-100 text-blue-600",
      path: "/tracking",
    },
    {
      title: "My Route",
      icon: Route,
      color: "bg-green-100 text-green-600",
      path: "/route",
    },
    {
      title: "Alerts",
      icon: Bell,
      color: "bg-yellow-100 text-yellow-600",
      path: "/notifications",
    },
    {
      title: "Profile",
      icon: User,
      color: "bg-purple-100 text-purple-600",
      path: "/profile",
    },
  ];

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-800 mb-5">
        Quick Actions
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {actions.map((action, index) => {
          const Icon = action.icon;

          return (
            <motion.button
              key={action.title}
              onClick={() => navigate(action.path)}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                delay: 0.1 * index,
                duration: 0.3,
              }}
              whileHover={{
                scale: 1.05,
                y: -5,
              }}
              whileTap={{
                scale: 0.95,
              }}
              className="bg-white rounded-3xl shadow-lg p-6 flex flex-col items-center justify-center gap-4"
            >
              <div className={`${action.color} p-4 rounded-2xl`}>
                <Icon size={30} />
              </div>

              <span className="font-semibold text-gray-700">
                {action.title}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export default QuickActions;