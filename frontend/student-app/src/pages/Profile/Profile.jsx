import Navbar from "../../components/Navbar/Navbar";
import BottomNavigation from "../../components/BottomNavigation/BottomNavigation";

import StudentProfile from "../../components/StudentProfile/StudentProfile";
import BusDetails from "../../components/BusDetails/BusDetails";
import AccountActions from "../../components/AccountActions/AccountActions";


function Profile() {


  return (

    <div className="min-h-screen bg-gray-100 pb-20">


      <Navbar />



      <main className="max-w-5xl mx-auto p-6">


        <h1 className="text-3xl font-bold text-gray-800">
          👤 My Profile
        </h1>


        <p className="text-gray-500 mt-2 mb-6">
          Manage your account and bus information.
        </p>




        <div className="space-y-6">


          <StudentProfile />


          <BusDetails />


          <AccountActions />


        </div>



      </main>




      <BottomNavigation />


    </div>

  );
}


export default Profile;