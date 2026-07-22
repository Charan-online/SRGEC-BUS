import { useState } from "react";

function PreferenceToggle({ title, description }) {

  const [enabled, setEnabled] = useState(true);


  return (
    <div className="flex items-center justify-between">

      <div>

        <h3 className="font-semibold text-gray-800">
          {title}
        </h3>

        <p className="text-sm text-gray-500">
          {description}
        </p>

      </div>


      <button
        onClick={() => setEnabled(!enabled)}
        className={`w-14 h-7 rounded-full transition ${
          enabled
            ? "bg-blue-600"
            : "bg-gray-300"
        }`}
      >

        <div
          className={`w-6 h-6 bg-white rounded-full shadow transform transition ${
            enabled
              ? "translate-x-7"
              : "translate-x-1"
          }`}
        />

      </button>


    </div>
  );
}

export default PreferenceToggle;