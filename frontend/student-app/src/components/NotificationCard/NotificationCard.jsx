function NotificationCard({ icon, title, message, time, type }) {

  return (
    <div className="bg-white rounded-2xl shadow-md p-5 flex gap-4 hover:shadow-lg transition">

      {/* Icon */}
      <div className="text-3xl">
        {icon}
      </div>


      {/* Content */}
      <div className="flex-1">

        <div className="flex justify-between items-start">

          <h3 className="font-semibold text-gray-800">
            {title}
          </h3>


          <span
            className={`text-xs px-3 py-1 rounded-full ${
              type === "urgent"
                ? "bg-red-100 text-red-600"
                : type === "info"
                ? "bg-blue-100 text-blue-600"
                : "bg-green-100 text-green-600"
            }`}
          >

            {type}

          </span>


        </div>



        <p className="text-gray-500 mt-2">
          {message}
        </p>


        <p className="text-sm text-gray-400 mt-3">
          {time}
        </p>


      </div>


    </div>
  );
}

export default NotificationCard;