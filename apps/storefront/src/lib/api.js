const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

export async function catalogRequest(path, signal) {
  const response = await fetch(`${apiBaseUrl}/api/catalog${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  })
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(payload.error || 'The catalog could not be loaded')
    error.status = response.status
    throw error
  }

  return payload
}
