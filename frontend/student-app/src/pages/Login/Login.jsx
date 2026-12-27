import {Eye, EyeOff} from 'lucide-react'
import { useState, useEffect } from "react";
import useAuth from "../../hooks/UseAuth";
import { Navigate, useLocation } from "react-router-dom";
import logo from "../../assets/images/srgec-bus-logo.png";
import Card from "../../components/UI/Card/Card";
import Input from "../../components/UI/Input/Input";
import Button from "../../components/UI/Button/Button";
function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const reminder=useLocation().state?.reminder
  const {login,user} = useAuth()
  const [error,setError] = useState("")
  useEffect(()=>{
    if (user?.role==='admin') window.location.replace('/admin/')
  },[user])
  if(user?.role==='admin') return <a href="/admin/">Open transport office</a>
  if (user) return <Navigate to={reminder ? {pathname:"/tracking",search:reminder} : "/dashboard"} replace />
  async function handleLogin(event) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    setError("")
    const form = new FormData(event.currentTarget)
    try {
      await login({id:form.get("id").trim(),password:form.get("password"),remember:form.has("remember")})
    } catch (err) {
      setError(err instanceof TypeError || err instanceof SyntaxError ? "Unable to reach the server." : err.message)
    } finally { setLoading(false) }
  }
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
          <p className="text-slate-600 mt-2">
            Sign in to continue to
          </p>
          <h2 className="text-xl font-semibold text-gray-800 mt-1">
            SRGEC BUS
          </h2>
        </div>
        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-5">
          {/* Account ID */}
          <div>
            <label htmlFor="student" className="block text-sm font-medium text-gray-700 mb-2">
              Account ID
            </label>
            <Input
              id="student" name="id" required autoComplete="username" type="text"
              placeholder="Enter your Account ID"
            />
          </div>
          {/* Password */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <div className="relative">
              <Input
                className="pr-14" id="password" name="password" required autoComplete="current-password" type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1 inset-y-0 px-3 text-slate-700 hover:text-blue-600"
              >
                {showPassword ? <EyeOff aria-hidden="true" size={21}/> : <Eye aria-hidden="true" size={21}/>}
              </button>
            </div>
          </div>
          {/* Remember Me + Forgot Password */}
          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-gray-600">
              <input
                name="remember" type="checkbox"
                className="w-4 h-4 accent-blue-600"
              />
              Remember Me
            </label>
            <details><summary>Forgot password?</summary>Contact the transport office to reset your password.</details>
          </div>
          {/* Login Button */}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <Button type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
export default Login;