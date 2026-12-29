/**
 * One tiny completion per model decides whether the account can actually use
 * it. Status codes alone are misleading (a withdrawn model answers 400, a
 * region-locked one 403, an opt-in one 400 with a specific reason), so the
 * body is classified too.
 *
 * This is the only part of the plugin that spends tokens: one short request per
 * newly seen model, cached for `cacheTtlMs`.
 */

/** @typedef {'ok' | 'privacy' | 'region' | 'deprecated' | 'unavailable' | 'missing' | 'rate-limited' | 'error'} ProbeStatus */

const CLASSIFIERS = /** @type {const} */ ([
  [/trains on request data/iu, 'privacy'],
  [/not available in your country|regionerror|unsupported_country/iu, 'region'],
  [/has been deprecated|modeldeprecated/iu, 'deprecated'],
  [/model is unavailable|endpoint is unavailable/iu, 'unavailable'],
  [/model not found|unknown model/iu, 'missing'],
])

/**
 * @param {number} status
 * @param {string} body
 * @returns {ProbeStatus}
 */
export function classifyProbe(status, body) {
  for (const [pattern, verdict] of CLASSIFIERS) {
    if (pattern.test(body)) return /** @type {ProbeStatus} */ (verdict)
  }
  if (status === 200) return 'ok'
  if (status === 404) return 'missing'
  if (status === 410) return 'deprecated'
  if (status === 429) return 'rate-limited'
  if (status === 403) return 'region'
  return 'error'
}

/**
 * @param {string} id model id
 * @param {{ apiBase: string, apiKey: string, sessionHeader: string, timeoutMs?: number }} options
 * @returns {Promise<{ id: string, status: ProbeStatus, detail?: string }>}
 */
export async function probeModel(id, options) {
  const url = `${options.apiBase}/chat/completions`
  let status = 0
  let body = ''
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${options.apiKey}`,
        'content-type': 'application/json',
        accept: 'application/json',
        'user-agent': 'dsh-cordis-set/0.1',
        'x-opencode-session': options.sessionHeader,
      },
      body: JSON.stringify({
        model: id,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 64,
        stream: false,
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
    })
    status = response.status
    body = await response.text()
  } catch (error) {
    return { id, status: 'error', detail: error instanceof Error ? error.message : String(error) }
  }

  const verdict = classifyProbe(status, body)
  return verdict === 'ok'
    ? { id, status: verdict }
    : { id, status: verdict, detail: `HTTP ${status}: ${body.slice(0, 160).replace(/\s+/gu, ' ')}` }
}

/**
 * Probe a batch with a small concurrency window.
 * @param {string[]} ids
 * @param {{ apiBase: string, apiKey: string, sessionHeader: string, timeoutMs?: number, concurrency?: number }} options
 * @returns {Promise<Map<string, { status: ProbeStatus, detail?: string }>>}
 */
export async function probeModels(ids, options) {
  const results = new Map()
  const queue = [...ids]
  const width = Math.max(1, options.concurrency ?? 4)
  await Promise.all(Array.from({ length: Math.min(width, queue.length) }, async () => {
    while (queue.length > 0) {
      const id = queue.shift()
      if (id === undefined) return
      const { status, detail } = await probeModel(id, options)
      results.set(id, detail === undefined ? { status } : { status, detail })
    }
  }))
  return results
}
