import { Eye, EyeOff, GraduationCap, Users, ShieldCheck } from 'lucide-react'
import { useState, useEffect } from 'react'
import useAuth from '../../hooks/UseAuth'
import { Navigate, useLocation } from 'react-router-dom'

import { Brand, Theme } from '../../Kit'
import Input from '../../components/UI/Input/Input'
import Button from '../../components/UI/Button/Button'
function Login() {
  const [role, setRole] = useState('Student')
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
    <main className="signin">
      <div className="art">
        <img src="/campus.png" alt="Yellow bus outside the college campus" />
      </div>
      <section className="access">
        <div className="row">
          <img width="54" height="54" src="/college.jpeg" alt="SRGEC seal" />
          <Brand />
          <Theme />
        </div>
        <p>
          Seshadri Rao Gudlavalleru Engineering College
          <br />
          Gudlavalleru, Andhra Pradesh
        </p>
        <h1>Welcome back</h1>
        <div className="roles">
          {[
            ['Student', GraduationCap],
            ['Faculty', Users],
            ['Admin', ShieldCheck],
          ].map(([r, I]) => (
            <button key={r} aria-pressed={r === role} onClick={() => setRole(r)}>
              <I size={18} />
              {r}
            </button>
          ))}
        </div>
        {role === 'Faculty' && (
          <p>Use a rider account issued by the transport office, or explore the faculty demo below.</p>
        )}
        <form onSubmit={handleLogin} className="space-y-5">
          {/* Account ID */}
          <div>
            <label htmlFor="student" className="block text-sm font-medium text-gray-700 mb-2">
              {role === 'Student' ? 'Roll number' : 'Employee ID'}
            </label>
            <Input
              id="student"
              aria-label="Account ID"
              name="id"
              required
              autoComplete="username"
              type="text"
              placeholder={role === 'Student' ? 'Enter your roll number' : 'Enter your employee ID'}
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
          {(role === 'Admin' || error.includes('authenticator')) && (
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
          )}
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
            {loading ? 'Logging in...' : 'Sign in'}
          </Button>
        </form>
        <a className="demo-link" href={'/preview/dashboard?role=' + role}>
          Explore {role.toLowerCase()} demo →
        </a>
      </section>
    </main>
  )
}
export default Login
