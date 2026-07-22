import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import SettingsCard from "../../components/SettingsCard/SettingsCard";
import PreferenceToggle from "../../components/PreferenceToggle/PreferenceToggle";
import HelpSection from "../../components/HelpSection/HelpSection";


function Settings() {


  return (

    <div className="min-h-screen bg-gray-100 pb-20">


      <Navbar />



      <main className="max-w-5xl mx-auto p-6">


        <h1 className="text-3xl font-bold text-gray-800">
          ⚙️ Settings
        </h1>


        <p className="text-gray-500 mt-2 mb-6">
          Customize your SRGEC BUS experience.
        </p>




        <div className="space-y-6">



          <SettingsCard
            title="Notifications"
            icon="🔔"
          >

            <div className="space-y-5">


              <PreferenceToggle
                title="Bus Arrival Alerts"
                description="Get alerts before bus arrival."
              />


              <PreferenceToggle
                title="Delay Alerts"
                description="Receive delay notifications."
              />


              <PreferenceToggle
                title="Announcements"
                description="Get college announcements."
              />


            </div>


          </SettingsCard>





          <SettingsCard
            title="App Preferences"
            icon="📱"
          >

            <div className="space-y-4">


              <button className="w-full text-left bg-gray-50 p-4 rounded-xl">
                🌙 Dark Mode
              </button>


              <button className="w-full text-left bg-gray-50 p-4 rounded-xl">
                🌐 Language
              </button>


            </div>


          </SettingsCard>





          <SettingsCard
            title="Support"
            icon="🛠️"
          >

            <HelpSection />

          </SettingsCard>



        </div>



      </main>



      <BottomNavigation />


    </div>

  );
}


export default Settings;