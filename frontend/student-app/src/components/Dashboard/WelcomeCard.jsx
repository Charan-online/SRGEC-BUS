import useAuth from "../../hooks/UseAuth";
import { CalendarDays, Sun } from "lucide-react";
import { motion } from "framer-motion";

function WelcomeCard() {
  const {user} = useAuth();
  const today = new Date();

  const date = today.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: -25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 rounded-3xl text-white p-7 shadow-xl"
    >
      <div className="flex justify-between items-center">

        <div>

          <div className="flex items-center gap-2 mb-2">

            <Sun size={22} />

            <span className="text-sm opacity-90">
              SRGEC Transport
            </span>

          </div>

          <h1 className="text-3xl font-bold">
            Welcome back, {user.name} 👋
          </h1>

          <div className="flex items-center gap-2 mt-3 opacity-90">

            <CalendarDays size={18} />

            <span>{date}</span>

          </div>

        </div>

      </div>
    </motion.div>
  );
}

export default WelcomeCard;