import Device from '../../Device'
import AccountActions from '../../components/AccountActions/AccountActions'
import AvailableBuses from '../../components/AvailableBuses/AvailableBuses'
import { useBus } from '../../hooks/useBus'
export default function Settings() {
  const { loading, failed } = useBus()
  return (
    <>
      <h1>Settings</h1>
      <p>Choose the bus to show on this device. You can switch buses on the dashboard at any time.</p>
      {!loading && !failed && <AvailableBuses />}
      <section className="panel">
        <h2>Account support</h2>
        <p>Contact the transport office to change your assigned stops or request a password reset.</p>
      </section>
      <Device />
      <AccountActions />
    </>
  )
}
