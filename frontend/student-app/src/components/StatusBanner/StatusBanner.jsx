function StatusBanner() {
  return (
    <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-2xl shadow-lg p-6">

      <div className="flex items-center justify-between flex-wrap gap-4">

        <div>

          <h2 className="text-2xl font-bold">
            🟢 Bus Running Normally
          </h2>

          <p className="mt-2 text-green-100">
            Bus <strong>SRGEC-12</strong> is currently travelling from
            <strong> Machilipatnam</strong> to
            <strong> Gudlavalleru</strong>.
          </p>

        </div>

        <div className="text-center">

          <p className="text-green-100">
            Estimated Arrival
          </p>

          <h1 className="text-5xl font-bold">
            12
          </h1>

          <p className="text-green-100">
            Minutes
          </p>

        </div>

      </div>

    </div>
  );
}

export default StatusBanner;