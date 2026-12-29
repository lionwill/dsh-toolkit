/**
 * Plugin configuration: defaults plus a small, strict normalizer.
 *
 * The plugin deliberately declares no schemastery schema yet: every field is a
 * plain scalar, so a missing or mistyped value must never stop the host from
 * booting. `normalizeConfig` therefore clamps instead of throwing.
 */

const MODES = ['off', 'dry-run', 'auto']
const PROBE_MODES = ['off', 'new', 'all']
const PLANS = ['go', 'go-plus', 'go-teams']
const CATALOG_REPAIR_MODES = ['off', 'auto']

export const DEFAULTS = {
  /** `off` does nothing, `dry-run` only reports, `auto` may write settings. */
  mode: 'dry-run',
  /** llm-pi-ai route key this plugin owns. */
  provider: 'opencode-go',
  /** Credential reference resolved through ctx.credentials. */
  apiKeyEnv: 'OPENCODE_GO_API_KEY',
  /** Which plan's column of the docs table supplies the monthly limits. */
  plan: 'go',
  /** OpenAI-compatible base URL of the Go gateway. */
  apiBase: 'https://opencode.ai/inference/go/v1',
  /** Plan documentation page that publishes the usage-limit table. */
  docsUrl: 'https://opencode.ai/v2/docs/console/go/',
  /** Delay after mount before the first sync, in ms (keeps boot non-blocking). */
  startupDelayMs: 3_000,
  /** Re-run interval in ms; 0 disables the timer (startup-only). */
  intervalMs: 0,
  /** Which models to probe: none, only ids the config does not have yet, or all. */
  probe: 'new',
  /** How long parsed limits / probe results stay fresh, in ms. */
  cacheTtlMs: 6 * 60 * 60 * 1_000,
  /** Per-request HTTP timeout, in ms. */
  requestTimeoutMs: 20_000,
  /** Value of the required `x-opencode-session` header on probe requests. */
  sessionHeader: 'dsh-cordis-set',
  /** Also own the route's api/baseURL/headers, instead of leaving them as authored. */
  manageRoute: false,
  /**
   * Add models the gateway sells but the installed pi-ai catalog lacks to the
   * catalog on disk, so the NEXT start already serves them. Only runs while
   * mode is auto (dry-run must not write anything).
   */
  catalogRepair: 'auto',
  /** Checkout whose node_modules holds pi-ai; empty auto-detects from cwd/argv. */
  catalogCheckout: '',
  /** JSON file with exact metadata for gateway models pi-ai does not ship yet. */
  catalogExtras: '',
  /** Where the last report and the sync log are written; `~` is expanded. */
  reportDir: '~/.dsh/cache/dsh-cordis-set',
  /** Touch this file inside reportDir to run one sync without restarting; '' disables it. */
  triggerFile: 'run',
}

/**
 * Coerce one raw config object into the shape the runner expects.
 * @param {Record<string, unknown>} [raw]
 * @returns {typeof DEFAULTS}
 */
export function normalizeConfig(raw = {}) {
  const pick = (key, allowed) => (allowed.includes(raw[key]) ? raw[key] : DEFAULTS[key])
  const num = (key, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
    const value = Number(raw[key])
    return Number.isFinite(value) && value >= min && value <= max ? value : DEFAULTS[key]
  }
  const str = (key) => (typeof raw[key] === 'string' && raw[key].trim() !== '' ? raw[key].trim() : DEFAULTS[key])
  const bool = (key) => (typeof raw[key] === 'boolean' ? raw[key] : DEFAULTS[key])

  return {
    mode: pick('mode', MODES),
    provider: str('provider'),
    apiKeyEnv: str('apiKeyEnv'),
    plan: pick('plan', PLANS),
    apiBase: str('apiBase').replace(/\/+$/u, ''),
    docsUrl: str('docsUrl'),
    startupDelayMs: num('startupDelayMs', { max: 600_000 }),
    intervalMs: num('intervalMs', { max: 86_400_000 }),
    probe: pick('probe', PROBE_MODES),
    cacheTtlMs: num('cacheTtlMs', { min: 60_000 }),
    requestTimeoutMs: num('requestTimeoutMs', { min: 1_000, max: 300_000 }),
    sessionHeader: str('sessionHeader'),
    manageRoute: bool('manageRoute'),
    catalogRepair: pick('catalogRepair', CATALOG_REPAIR_MODES),
    catalogCheckout: str('catalogCheckout'),
    catalogExtras: str('catalogExtras'),
    reportDir: str('reportDir'),
    triggerFile: typeof raw.triggerFile === 'string' ? raw.triggerFile.trim() : DEFAULTS.triggerFile,
  }
}

/** @param {string} value */
export function expandHome(value) {
  return value.startsWith('~/') ? `${process.env.HOME ?? ''}${value.slice(1)}` : value
}
