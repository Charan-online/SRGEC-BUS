function SettingsCard({ title, icon, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <div className="flex items-center gap-3 mb-5">

        <span className="text-3xl">
          {icon}
        </span>

        <h2 className="text-xl font-bold text-gray-800">
          {title}
        </h2>

      </div>

      {children}

    </div>
  );
}

export default SettingsCard;