import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import NotificationCard from "../../components/NotificationCard/NotificationCard";


function Notifications() {


  const notifications = [

    {
      icon: "🚌",
      title: "Bus Started",
      message:
        "Your assigned bus SRGEC-12 has started from Machilipatnam.",
      time:
        "5 minutes ago",
      type:
        "info"
    },


    {
      icon: "⏰",
      title: "Bus Delay Alert",
      message:
        "Your bus is delayed by approximately 10 minutes.",
      time:
        "20 minutes ago",
      type:
        "urgent"
    },


    {
      icon: "📍",
      title: "Route Update",
      message:
        "Bus route timings have been updated.",
      time:
        "Yesterday",
      type:
        "info"
    },


    {
      icon: "📢",
      title: "College Announcement",
      message:
        "Buses will leave campus at 4:30 PM tomorrow.",
      time:
        "2 days ago",
      type:
        "success"
    }

  ];



  return (

    <div className="min-h-screen bg-gray-100 pb-20">


      <Navbar />



      <main className="max-w-5xl mx-auto p-6">


        <h1 className="text-3xl font-bold text-gray-800">
          🔔 Notifications
        </h1>


        <p className="text-gray-500 mt-2 mb-6">
          Stay updated with bus alerts and announcements.
        </p>



        <div className="bg-blue-600 text-white rounded-xl p-4 mb-6">

          You have {notifications.length} notifications

        </div>




        <div className="space-y-5">


          {notifications.map((item,index)=>(

            <NotificationCard
              key={index}
              {...item}
            />

          ))}


        </div>


      </main>



      <BottomNavigation />


    </div>

  );
}


export default Notifications;