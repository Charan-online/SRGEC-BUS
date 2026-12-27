export default function Operations({ data }) {
  const hours = Math.floor(data.uptime / 3600)
  const minutes = Math.floor((data.uptime % 3600) / 60)
  const metrics = [
    ['Live connections', data.connections],
    ['Server uptime', hours + 'h ' + minutes + 'm'],
    ['Pending notifications', data.pending],
    ['Office MFA', data.mfa ? 'Enabled' : 'Off'],
  ]
  return (
    <>
      <h1>Service health</h1>
      <div className="metrics">
        {metrics.map(([label, value]) => (
          <div key={label}>
            {label}
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {!data.mfa && (
        <p role="alert">
          Your office account uses a password only. Ask the server operator to enable authenticator
          verification.
        </p>
      )}
      <section>
        <h2>Arrival accuracy</h2>
        <p>
          Last 30 days. Each confirmed stop is compared with its first next-stop prediction made at least
          150 metres away. Smaller errors are better.
        </p>
        {!data.errors.length ? (
          <p role="status">
            No paired predictions yet. Results appear after a predicted stop has a confirmed GPS arrival.
          </p>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Arrival accuracy by bus">
            <table>
              <thead>
                <tr>
                  <th>Bus</th>
                  <th>Samples</th>
                  <th>Mean absolute error</th>
                  <th>Within 2 min</th>
                </tr>
              </thead>
              <tbody>
                {data.errors.map((row) => (
                  <tr key={row.bus}>
                    <th scope="row">{row.bus}</th>
                    <td>{row.samples}</td>
                    <td>{row.minutes} min</td>
                    <td>{Math.round((100 * row.close) / row.samples)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <h2>Push notifications</h2>
        <p>
          Since the last server start. Acceptance by a push provider does not confirm delivery to a
          phone.
        </p>
        <div className="actions">
          <strong>{data.delivered} accepted</strong>
          <span>{data.retried} retries scheduled</span>
          <span>{data.discarded} discarded</span>
        </div>
      </section>
    </>
  )
}
