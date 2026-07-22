import { useState } from "react";
import { useNavigate } from "react-router-dom";

import logo from "../../assets/images/srgec-bus-logo.png";

import Card from "../../components/UI/Card/Card";
import Input from "../../components/UI/Input/Input";
import Button from "../../components/UI/Button/Button";


function Login() {

  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);


  const navigate = useNavigate();



  const handleLogin = () => {

    setLoading(true);


    setTimeout(() => {

      setLoading(false);

      navigate("/dashboard");

    }, 2000);

  };



  return (

    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-blue-200 flex items-center justify-center px-4">


      <Card className="w-full max-w-md">


        {/* Logo */}

        <div className="flex justify-center mb-4">

          <img
            src={logo}
            alt="SRGEC BUS Logo"
            className="w-24 h-24 object-contain"
          />

        </div>



        {/* Heading */}

        <div className="text-center mb-8">


          <h1 className="text-3xl font-bold text-blue-700">
            Welcome Back 👋
          </h1>


          <p className="text-gray-500 mt-2">
            Sign in to continue to
          </p>


          <h2 className="text-xl font-semibold text-gray-800 mt-1">
            SRGEC BUS
          </h2>


        </div>




        {/* Login Form */}

        <div className="space-y-5">



          {/* Student ID */}

          <div>

            <label className="block text-sm font-medium text-gray-700 mb-2">
              Student ID
            </label>


            <Input
              type="text"
              placeholder="Enter your Student ID"
            />


          </div>





          {/* Password */}

          <div>


            <label className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>



            <div className="relative">


              <Input

                type={showPassword ? "text" : "password"}

                placeholder="Enter your password"

              />



              <button

                type="button"

                onClick={() => setShowPassword(!showPassword)}

                className="absolute right-4 top-3 text-gray-500 hover:text-blue-600"

              >

                {showPassword ? "🙈" : "👁️"}


              </button>



            </div>


          </div>






          {/* Remember Me + Forgot Password */}



          <div className="flex items-center justify-between text-sm">


            <label className="flex items-center gap-2 text-gray-600">


              <input

                type="checkbox"

                className="w-4 h-4 accent-blue-600"

              />


              Remember Me


            </label>




            <button

              type="button"

              className="text-blue-600 hover:underline"

            >

              Forgot Password?


            </button>



          </div>






          {/* Login Button */}



          <Button onClick={handleLogin}>


            {loading ? "Logging in..." : "Login"}


          </Button>




        </div>



      </Card>



    </div>

  );

}



export default Login;