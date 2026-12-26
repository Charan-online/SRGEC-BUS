import useAuth from "../../hooks/UseAuth";
import { useNavigate } from "react-router-dom";

function Navbar() {

  const {user} = useAuth();
  const navigate = useNavigate();


  return (

    <nav className="bg-white shadow-md px-6 py-4 hidden md:flex justify-between items-center">


      {/* Logo */}

      <h1

        onClick={() => navigate("/dashboard")}

        className="text-2xl font-bold text-blue-700 cursor-pointer"

      >

        🚌 SRGEC BUS

      </h1>




      {user.role==='admin' && <a href="/admin/">Transport office</a>}

      <div className="flex gap-6">


        <button
          onClick={() => navigate("/dashboard")}
          className="text-gray-600 hover:text-blue-600"
        >
          Home
        </button>



        <button
          onClick={() => navigate("/tracking")}
          className="text-gray-600 hover:text-blue-600"
        >
          Tracking
        </button>



        <button
          onClick={() => navigate("/notifications")}
          className="text-gray-600 hover:text-blue-600"
        >
          🔔
        </button>



        <button
          onClick={() => navigate("/profile")}
          className="text-gray-600 hover:text-blue-600"
        >
          👤
        </button>



        <button
          onClick={() => navigate("/settings")}
          className="text-gray-600 hover:text-blue-600"
        >
          ⚙️
        </button>


      </div>


    </nav>

  );
}


export default Navbar;