import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import WelcomeCard from "../../components/Dashboard/WelcomeCard";
import BusStatusCard from "../../components/Dashboard/BusStatusCard";
import DashboardStats from "../../components/Dashboard/DashboardStats";
import QuickActions from "../../components/Dashboard/QuickActions";
import RecentActivity from "../../components/Dashboard/RecentActivity";

import MapPreview from "../../components/MapPreview/MapPreview";

import { motion } from "framer-motion";

function Dashboard() {
  return (
    <div className="min-h-screen bg-slate-100 pb-24">
      {/* Navbar */}
      <Navbar />

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-6">

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="space-y-6"
        >

          {/* Welcome */}
          <WelcomeCard />

          {/* Bus Status */}
          <BusStatusCard />

          {/* Dashboard Statistics */}
          <DashboardStats />

          {/* Live Map */}
          <div>
            <h2 className="text-xl font-bold text-gray-800 mb-4">
              Live Bus Location
            </h2>

            <MapPreview />
          </div>

          {/* Quick Actions */}
          <QuickActions />

          {/* Recent Activity */}
          <RecentActivity />

        </motion.div>

      </main>

      {/* Bottom Navigation */}
      <BottomNavigation />
    </div>
  );
}

export default Dashboard;