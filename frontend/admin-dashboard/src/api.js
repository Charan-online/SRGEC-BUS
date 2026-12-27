export default async function api(path, body, signal) {
  const response = await fetch('/api/' + path, {
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(12000)])
      : AbortSignal.timeout(path === 'admin/import' ? 120000 : 12000),
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if ([401, 403].includes(response.status)) {
    window.location.replace('/')
    throw Error('Sign in as an administrator.')
  }
  if (response.status === 204) return null
  const data = await response.json()
  if (response.status === 409 && data.loss && confirm(data.error))
    return api(path, { ...body, confirmLoss: data.loss }, signal)
  if (!response.ok) throw Error(data.error || 'Unable to complete request')
  return data
}
