async function postScore(criteria, candidate, signal) {
  const response = await fetch('/api/score-candidate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ criteria, candidate }),
    signal,
  })

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json()
      if (body?.error) message = body.error
    } catch {
      // Non-JSON error body; keep the status-based message.
    }
    throw new Error(message)
  }

  return response.json()
}

/**
 * Scores every candidate with a bounded worker pool, reporting each result as it lands
 * so the UI can fill in progressively instead of blocking on the whole batch.
 */
export async function screenCandidates({
  criteria,
  candidates,
  concurrency = 4,
  onResult,
  signal,
}) {
  const results = new Array(candidates.length)
  let next = 0

  async function worker() {
    while (true) {
      if (signal?.aborted) return
      const index = next++
      if (index >= candidates.length) return

      let entry
      try {
        entry = { index, status: 'scored', data: await postScore(criteria, candidates[index], signal) }
      } catch (error) {
        if (error?.name === 'AbortError') return
        entry = { index, status: 'error', error: error?.message ?? 'Scoring failed.' }
      }

      results[index] = entry
      onResult?.(entry)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, candidates.length) }, () => worker()),
  )

  return results
}
