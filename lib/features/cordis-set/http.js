/** Minimal fetch helpers: every call is bounded and identified as this plugin. */

export const USER_AGENT = 'dsh-cordis-set/0.1'

/**
 * @param {string} url
 * @param {{ timeoutMs?: number, headers?: Record<string, string> }} [options]
 * @returns {Promise<Response>}
 */
export async function request(url, options = {}) {
  const response = await fetch(url, {
    method: 'GET',
    headers: { accept: '*/*', 'user-agent': USER_AGENT, ...options.headers },
    signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
  })
  return response
}

/**
 * @param {string} url
 * @param {{ timeoutMs?: number, headers?: Record<string, string> }} [options]
 * @returns {Promise<string>}
 */
export async function getText(url, options = {}) {
  const response = await request(url, options)
  const text = await response.text()
  if (!response.ok) throw new Error(`${url} answered ${response.status}: ${text.slice(0, 200)}`)
  return text
}

/**
 * @param {string} url
 * @param {{ timeoutMs?: number, headers?: Record<string, string> }} [options]
 * @returns {Promise<any>}
 */
export async function getJson(url, options = {}) {
  const text = await getText(url, options)
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`${url} did not return JSON: ${text.slice(0, 200)}`)
  }
}
