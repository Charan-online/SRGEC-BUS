import { useState } from 'react'
import useAuth from '../../hooks/UseAuth'

export default function AccountActions() {
  const { user, logout, changePassword } = useAuth()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (data.get('password') !== data.get('confirm')) return setError('The new passwords do not match.')
    setError('')
    setPending(true)
    try {
      await changePassword(data.get('current'), data.get('password'))
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }
  return (
    <section className="panel space-y-4">
      <details>
        <summary className="cursor-pointer font-semibold text-blue-700">Change password</summary>
        <form className="mt-4 space-y-4" onSubmit={submit}>
          <input name="username" value={user.id} autoComplete="username" readOnly hidden />
          <p>
            Use at least 12 characters and at most 72 bytes. Changing your password signs you out on all
            devices.
          </p>
          {['current', 'password', 'confirm'].map((field, i) => (
            <label key={field} className="block font-semibold">
              {['Current password', 'New password', 'Confirm new password'][i]}
              <input
                type="password"
                required
                name={field}
                minLength={i === 0 ? 1 : 12}
                autoComplete={i === 0 ? 'current-password' : 'new-password'}
                className="mt-1 block w-full rounded-xl border border-slate-300 p-3"
              />
            </label>
          ))}
          <button
            disabled={pending}
            className="w-full rounded-xl bg-blue-700 text-white p-3 font-semibold"
          >
            {pending ? 'Updating…' : 'Save password and sign out'}
          </button>
        </form>
      </details>
      {error && (
        <p className="text-red-700" role="alert">
          {error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-xl bg-red-50 p-3 font-semibold text-red-700"
        onClick={() =>
          logout().catch(() => setError('Could not sign out. Check your connection and retry.'))
        }
      >
        Log out
      </button>
    </section>
  )
}
