import useAuth from '../../hooks/UseAuth'
import { useBus } from '../../hooks/useBus'
import AccountActions from '../../components/AccountActions/AccountActions'
export default function Profile() {
  const { user } = useAuth()
  const { buses } = useBus()
  return (
    <>
      <h1>Profile</h1>
      <section className="panel">
        <h2>{user.name}</h2>
        <p>
          {user.id} · {user.role}
        </p>
        {buses.map((b) => (
          <p key={b.id} className="mt-3">
            {b.id} {b.stop && ' · ' + b.stop}
          </p>
        ))}
      </section>
      {user.role === 'admin' && (
        <a className="block text-blue-700" href="/admin/">
          Transport office
        </a>
      )}
      <AccountActions />
    </>
  )
}
