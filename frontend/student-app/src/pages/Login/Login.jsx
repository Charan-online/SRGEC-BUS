import { Eye, EyeOff, BusFront, ShieldCheck } from 'lucide-react'
import { useState, useEffect } from 'react'
import useAuth from '../../hooks/UseAuth'
import { Navigate, useLocation } from 'react-router-dom'

import Card from '../../components/UI/Card/Card'
import Input from '../../components/UI/Input/Input'
import Button from '../../components/UI/Button/Button'
function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const reminder = useLocation().state?.reminder
  const { login, user } = useAuth()
  const [error, setError] = useState('')
  useEffect(() => {
    if (user?.role === 'admin') window.location.replace('/admin/')
  }, [user])
  if (user?.role === 'admin') return <a href="/admin/">Open transport office</a>
  if (user)
    return (
      <Navigate to={reminder ? { pathname: '/tracking', search: reminder } : '/dashboard'} replace />
    )
  async function handleLogin(event) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      await login({
        id: form.get('id').trim(),
        password: form.get('password'),
        remember: form.has('remember'),
        code: form.get('code'),
      })
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof SyntaxError
          ? 'Unable to reach the server.'
          : err.message,
      )
    } finally {
      setLoading(false)
    }
  }
  return (
    <main className="min-h-screen bg-slate-100 grid place-items-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid md:grid-cols-2 rounded-3xl overflow-hidden shadow-xl bg-white">
        <section className="bg-[#10294f] text-white p-6 sm:p-10 flex flex-col justify-between gap-8">
          <div className="flex items-center gap-3 text-xl font-bold">
            <BusFront size={32} aria-hidden="true" />
            SRGEC Transport
          </div>
          <div className="hidden md:block">
            <p className="text-4xl font-bold tracking-tight leading-tight text-white">
              Your campus bus, at a glance.
            </p>
            <p className="mt-4 text-blue-100">
              Check your pickup, follow the bus and get updates when service changes.
            </p>
            <div className="mt-10 border-l-2 border-blue-400 ml-2 space-y-7">
              {['Boarding stop', 'En route', 'Campus'].map((label, i) => (
                <div key={label} className="flex gap-4 items-center -ml-[9px]">
                  <span
                    className={
                      'w-4 h-4 rounded-full border-4 border-[#10294f] ' +
                      (i === 1 ? 'bg-cyan-300 ring-2 ring-cyan-300' : 'bg-white')
                    }
                  />
                  {label}
                </div>
              ))}
            </div>
          </div>
          <a href="/tracker/" className="underline underline-offset-4 text-blue-100">
            Driver sign-in
          </a>
        </section>
        <Card className="w-full !border-0 !shadow-none">
          <h1 className="text-slate-900 mb-2">Welcome back</h1>
          <p className="text-slate-600 mb-6">Use your student or transport office account.</p>
          <form onSubmit={handleLogin} className="space-y-5">
            {/* Account ID */}
            <div>
              <label htmlFor="student" className="block text-sm font-medium text-gray-700 mb-2">
                Account ID
              </label>
              <Input
                id="student"
                name="id"
                required
                autoComplete="username"
                type="text"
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
                  className="pr-14"
                  id="password"
                  name="password"
                  required
                  autoComplete="current-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1 inset-y-0 px-3 text-slate-700 hover:text-blue-600"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" size={21} />
                  ) : (
                    <Eye aria-hidden="true" size={21} />
                  )}
                </button>
              </div>
            </div>
            <details open={error.includes('authenticator')} className="text-sm text-slate-700">
              <summary className="cursor-pointer flex items-center gap-2 font-semibold text-blue-800">
                <ShieldCheck size={18} />
                Office authenticator code
              </summary>
              <label className="block mt-3">
                Six-digit code
                <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
              </label>
            </details>
            <div className="flex flex-wrap gap-3 items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-gray-600">
                <input name="remember" type="checkbox" className="w-4 h-4 accent-blue-600" />
                Remember Me
              </label>
              <details>
                <summary>Forgot password?</summary>Contact the transport office to reset your password.
              </details>
            </div>
            {/* Login Button */}
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            <Button type="submit" disabled={loading}>
              {loading ? 'Logging in...' : 'Login'}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  )
}
export default Login
