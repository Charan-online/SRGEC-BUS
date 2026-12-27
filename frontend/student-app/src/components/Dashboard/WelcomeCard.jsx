import useAuth from '../../hooks/UseAuth'

export default function WelcomeCard() {
  const { user } = useAuth()
  return <h1 className="text-2xl tracking-tight">Welcome back, {user.name}</h1>
}
