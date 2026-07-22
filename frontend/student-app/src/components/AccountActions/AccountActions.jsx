function AccountActions() {

  return (

    <div className="bg-white rounded-2xl shadow-md p-6">


      <h2 className="text-xl font-bold text-gray-800 mb-5">
        ⚙️ Account Actions
      </h2>



      <div className="space-y-4">


        <button
          className="
          w-full
          bg-blue-50
          hover:bg-blue-100
          text-blue-700
          font-semibold
          py-3
          rounded-xl
          transition
          "
        >

          ✏️ Edit Profile

        </button>




        <button
          className="
          w-full
          bg-gray-50
          hover:bg-gray-100
          text-gray-700
          font-semibold
          py-3
          rounded-xl
          transition
          "
        >

          🔒 Change Password

        </button>





        <button
          className="
          w-full
          bg-red-50
          hover:bg-red-100
          text-red-600
          font-semibold
          py-3
          rounded-xl
          transition
          "
        >

          🚪 Logout

        </button>


      </div>


    </div>

  );
}


export default AccountActions;