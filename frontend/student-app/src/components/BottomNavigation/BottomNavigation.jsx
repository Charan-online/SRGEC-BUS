import { useNavigate, useLocation } from "react-router-dom";

function BottomNavigation() {

  const navigate = useNavigate();
  const location = useLocation();


  const menuItems = [
    {
      name: "Home",
      icon: "🏠",
      path: "/dashboard"
    },
    {
      name: "Track",
      icon: "📍",
      path: "/tracking"
    },
    {
      name: "Alerts",
      icon: "🔔",
      path: "/notifications"
    },
    {
      name: "Profile",
      icon: "👤",
      path: "/profile"
    },
    {
      name: "Settings",
      icon: "⚙️",
      path: "/settings"
    }
  ];


  return (

    <div
      className="
        fixed
        bottom-0
        left-0
        right-0
        bg-white
        shadow-lg
        border-t
        flex
        justify-around
        py-3
        md:hidden
        z-50
      "
    >

      {menuItems.map((item) => (

        <button

          key={item.path}

          onClick={() => navigate(item.path)}

          className={`flex flex-col items-center text-sm transition ${
            location.pathname === item.path
              ? "text-blue-600 font-semibold"
              : "text-gray-500"
          }`}

        >

          <span className="text-xl">
            {item.icon}
          </span>

          <span>
            {item.name}
          </span>

        </button>

      ))}


    </div>

  );
}


export default BottomNavigation;