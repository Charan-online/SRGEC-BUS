function StudentProfile() {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6">

      <div className="flex items-center gap-5">

        {/* Profile Image */}
        <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center text-4xl">
          👨‍🎓
        </div>


        <div>

          <h2 className="text-2xl font-bold text-gray-800">
            Charan Kumar
          </h2>

          <p className="text-gray-500">
            Computer Science Engineering
          </p>

          <p className="text-gray-500">
            Student ID: SRGEC2026CSE001
          </p>

        </div>

      </div>


    </div>
  );
}

export default StudentProfile;