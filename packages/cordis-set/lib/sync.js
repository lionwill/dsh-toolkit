/**
 * One sync pass: read → fetch → probe → merge → (maybe) write.
 *
 * Ordering is deliberate. Nothing is written until the live catalog, the
 * published limits and the current configuration have all been read, and every
 * remote failure leaves the configuration exactly as it was.
 */

import { getJson, getText } from './http.js'
import { parseLimits, parsePlanPrices } from './docs.js'
import { probeModels } from './probe.js'
import { buildProvider } from './build.js'
import { appendLog, readCache, writeCache, writeReport } from './cache.js'
import { readDefaultModel, readProviders, updateProviders } from './settings.js'
import { expandHome } from './config.js'
import { discoverCheckout, readExtras, repairCatalog } from './catalog.js'

/**
 * Resolve the configured credential reference through the harness seam.
 * @param {any} ctx
 * @param {string} ref
 * @returns {Promise<string>}
 */
export async function resolveApiKey(ctx, ref) {
  const resolved = await ctx.credentials.resolve(ref)
  const value = typeof resolved === 'string' ? resolved : resolved?.value
  if (typeof value !== 'string' || value === '') {
    throw new Error(`credential "${ref}" is empty; set the key on the Models settings page first`)
  }
  return value
}

/**
 * The live gateway catalog: ids plus the full model rows. The rows carry
 * `go.monthly_usage` — the per-plan monthly allowance — which is now the
 * authoritative discount source; the docs page is only needed for the plan
 * price.
 * @param {import('./config.js').DEFAULTS} config
 * @param {string} apiKey
 * @returns {Promise<{ ids: string[], models: any[] }>}
 */
export async function fetchLiveCatalog(config, apiKey) {
  const body = await getJson(`${config.apiBase}/models`, {
    headers: { authorization: `Bearer ${apiKey}` },
    timeoutMs: config.requestTimeoutMs,
  })
  const models = Array.isArray(body?.data)
    ? body.data.filter((model) => model !== null && typeof model === 'object'
      && typeof model.id === 'string' && model.id !== '')
    : []
  // A gateway hiccup must not look like "every model was withdrawn".
  if (models.length < 5) throw new Error(`models endpoint returned ${models.length} rows; refusing to treat that as a catalog`)
  return { ids: models.map((model) => model.id), models }
}

/** @deprecated Kept for older callers; use {@link fetchLiveCatalog}. */
export async function fetchLiveIds(config, apiKey) {
  return (await fetchLiveCatalog(config, apiKey)).ids
}

/**
 * Discount inputs published by the gateway itself: `go.monthly_usage[plan]`
 * is that plan's monthly allowance in USD. A `null` `monthly_usage` (or a
 * `null` entry for this plan) is an uncapped/free model.
 * @param {readonly any[]} models
 * @param {string} plan
 * @returns {Map<string, { label: string, limitUsd: number | null, free: boolean }>}
 */
export function limitsFromGateway(models, plan) {
  const limits = new Map()
  for (const model of Array.isArray(models) ? models : []) {
    if (model === null || typeof model !== 'object' || typeof model.id !== 'string' || model.id === '') continue
    const usage = model.go?.monthly_usage
    const label = typeof model.name === 'string' && model.name.trim() !== '' ? model.name.trim() : model.id
    if (usage === null) {
      limits.set(model.id, { label, limitUsd: null, free: true })
      continue
    }
    if (typeof usage !== 'object' || !Object.prototype.hasOwnProperty.call(usage, plan)) continue
    const amount = usage[plan]
    if (typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
      limits.set(model.id, { label, limitUsd: amount, free: false })
    } else if (amount === null) {
      limits.set(model.id, { label, limitUsd: null, free: true })
    }
  }
  return limits
}

/**
 * Plan price from the published page. The per-model limit table became
 * optional: the 2026-11 docs refresh removed it, and the gateway now publishes
 * `go.monthly_usage`; the table still feeds older gateways that lack it.
 * @param {string} html
 * @param {string} plan
 */
export function planFromPage(html, plan) {
  const prices = parsePlanPrices(html)
  const planPriceUsd = prices.get(plan) ?? null
  if (planPriceUsd === null) throw new Error(`plan price for "${plan}" not found; the page layout changed`)
  let limits = new Map()
  let limitsWarning
  try {
    limits = parseLimits(html, plan).byId
  } catch (error) {
    limitsWarning = `plan page no longer publishes the per-model limit table (${error instanceof Error ? error.message : String(error)}); using the gateway's go.monthly_usage`
  }
  return { planPriceUsd, prices, limits, ...(limitsWarning === undefined ? {} : { limitsWarning }) }
}

/**
 * A cached parse is JSON (plain objects); the live parse is Maps. Both must
 * reach `buildProvider` in the same shape.
 * @param {any} parsed
 */
function hydrateParsed(parsed) {
  const map = (value) => (value instanceof Map ? value : new Map(Object.entries(value ?? {})))
  return {
    planPriceUsd: parsed.planPriceUsd,
    limits: map(parsed.limits),
    prices: map(parsed.prices),
  }
}

/**
 * Parse the plan page, falling back to the last good parse when the layout moves.
 * @param {import('./config.js').DEFAULTS} config
 * @param {any} cache
 */
export async function fetchPlan(config, cache) {
  const cachedAt = Number(cache?.parsedAt ?? 0)
  const fresh = cache?.parsed !== undefined && Date.now() - cachedAt < config.cacheTtlMs
  // A cached parse keeps its own timestamp: a page that stays broken must be
  // retried on the next cycle instead of renewing its own TTL forever.
  if (fresh) return { parsed: hydrateParsed(cache.parsed), source: 'cache', parsedAt: cachedAt }
  try {
    const html = await getText(config.docsUrl, { timeoutMs: config.requestTimeoutMs })
    const parsed = planFromPage(html, config.plan)
    const { limitsWarning, ...clean } = parsed
    return {
      parsed: clean,
      source: 'live',
      parsedAt: Date.now(),
      ...(limitsWarning === undefined ? {} : { limitsWarning }),
    }
  } catch (error) {
    if (cache?.parsed !== undefined) {
      return {
        parsed: hydrateParsed(cache.parsed),
        source: 'stale-cache',
        parsedAt: cachedAt,
        warning: `plan page unusable (${error instanceof Error ? error.message : String(error)}); reusing the last good parse`,
      }
    }
    throw error
  }
}

/**
 * @param {import('./config.js').DEFAULTS} config
 * @param {string} apiKey
 * @param {string[]} liveIds
 * @param {Set<string>} known ids already described by the configuration
 * @param {any} cache
 */
export async function runProbes(config, apiKey, liveIds, known, cache) {
  if (config.probe === 'off') return { probes: new Map(), probed: 0, reused: 0, probesAt: Number(cache?.probesAt ?? 0) }

  const cached = new Map()
  const cacheFresh = cache?.probes !== undefined && Date.now() - Number(cache?.probesAt ?? 0) < config.cacheTtlMs
  if (cacheFresh) for (const [id, value] of Object.entries(cache.probes)) cached.set(id, value)

  const targets = (config.probe === 'all' ? liveIds : liveIds.filter((id) => !known.has(id)))
    .filter((id) => !cached.has(id))
  if (targets.length === 0) {
    return { probes: cached, probed: 0, reused: cached.size, probesAt: Number(cache?.probesAt ?? 0) }
  }

  const probed = await probeModels(targets, {
    apiBase: config.apiBase,
    apiKey,
    sessionHeader: config.sessionHeader,
    timeoutMs: config.requestTimeoutMs,
  })
  for (const [id, value] of probed) cached.set(id, value)
  return { probes: cached, probed: targets.length, reused: cached.size - targets.length, probesAt: Date.now() }
}

/**
 * Model ids the settings schema refused because the installed pi-ai catalog
 * does not describe them (it names them in `model "<id>" needs an api`).
 * @param {unknown} error
 * @returns {string[]}
 */
/**
 * Add gateway models the installed catalog lacks to the catalog on disk.
 *
 * The running process keeps the catalog it imported at boot, so a repair here
 * only pays off on the next start; the sync still drops the ids the schema
 * rejects (the fallback below) and says a restart is needed.
 * @param {import('./config.js').DEFAULTS} config
 * @param {readonly string[]} liveIds
 * @returns {ReturnType<typeof repairCatalog> & { skipped: boolean }}
 */
export function repairInstalledCatalog(config, liveIds) {
  const skipped = { checkout: undefined, installs: 0, files: [], added: [], errors: [], restartRequired: false, skipped: true }
  if (config.catalogRepair !== 'auto' || config.mode !== 'auto') return skipped
  let extras = {}
  const errors = []
  if (config.catalogExtras !== '') {
    try {
      extras = readExtras(expandHome(config.catalogExtras))
    } catch (error) {
      errors.push('cannot read catalogExtras: ' + String(error?.message ?? error))
    }
  }
  const result = repairCatalog({
    checkout: discoverCheckout(config.catalogCheckout === '' ? undefined : expandHome(config.catalogCheckout)),
    extras,
    liveIds,
    apiBase: config.apiBase,
  })
  return { ...result, errors: [...errors, ...result.errors], skipped: false }
}

export function missingCatalogIds(error) {
  const text = error instanceof Error ? error.message : String(error)
  const ids = new Set()
  // DSH 0.4.0 / pi-ai: a model the installed catalog lacks is reported in one of
  // two shapes — `model "X" needs an api` on a single-protocol route, or
  // `cannot serve model "X"` when the route mixes protocols and none can be
  // inferred. Both name exactly the ids the write must skip.
  for (const match of text.matchAll(/model "([^"]+)" needs an (?:api|baseURL)/gu)) ids.add(match[1])
  for (const match of text.matchAll(/cannot serve model "([^"]+)"/gu)) ids.add(match[1])
  return [...ids]
}

/**
 * @param {any} ctx
 * @param {import('./config.js').DEFAULTS} config
 * @returns {Promise<any>} the report that was produced (also written to disk)
 */
export async function runOnce(ctx, config) {
  const at = new Date().toISOString()
  const dir = expandHome(config.reportDir)
  if (config.mode === 'off') return { at, mode: config.mode, skipped: 'mode-off' }

  const apiKey = await resolveApiKey(ctx, config.apiKeyEnv)
  const { providers } = readProviders(ctx)
  const current = providers[config.provider]
  const currentIds = new Set((current?.models ?? []).map((model) => model.id))

  const { ids: liveIds, models } = await fetchLiveCatalog(config, apiKey)
  const cache = await readCache(dir)
  const plan = await fetchPlan(config, cache)
  const gatewayLimits = limitsFromGateway(models, config.plan)
  const limits = new Map(plan.parsed.limits)
  for (const [id, limit] of gatewayLimits) limits.set(id, limit)
  const limitSource = gatewayLimits.size > 0
    ? 'gateway'
    : plan.parsed.limits.size > 0
      ? plan.source === 'live' ? 'page' : 'cache'
      : 'none'
  const { probes, probed, probesAt } = await runProbes(config, apiKey, liveIds, currentIds, cache)
  // Repair the on-disk catalog before merging: this process keeps the copy it
  // imported at boot, but the next start gets the full model set without anyone
  // remembering a maintenance step.
  const catalogRepair = repairInstalledCatalog(config, liveIds)

  const built = buildProvider({
    current,
    liveIds,
    limits,
    planPriceUsd: plan.parsed.planPriceUsd,
    probes,
    options: {
      provider: config.provider,
      apiKeyEnv: config.apiKeyEnv,
      apiBase: config.apiBase,
      sessionHeader: config.sessionHeader,
      manageRoute: config.manageRoute,
      defaultModel: readDefaultModel(ctx),
    },
  })
  let { provider } = built
  const { report } = built

  if (plan.warning !== undefined) report.warnings.push(plan.warning)
  if (plan.limitsWarning !== undefined && gatewayLimits.size === 0) report.warnings.push(plan.limitsWarning)
  if (gatewayLimits.size === 0 && limits.size === 0) {
    report.warnings.push('未从网关或文档页取得月度额度，本轮折扣后缀缺失')
  }
  if (catalogRepair.added.length > 0) {
    report.warnings.push(
      '已向 pi-ai 目录补写 ' + String(catalogRepair.added.length) + ' 个模型：'
      + catalogRepair.added.join(', ') + '（重启 DSH 后可用）',
    )
  }
  for (const error of catalogRepair.errors) report.warnings.push('目录自愈：' + error)

  let written = false
  // A model the live gateway sells but the installed pi-ai catalog does not
  // describe has no wire protocol to inherit: an entry alone cannot say
  // "Anthropic messages at .../go/anthropic". The settings schema rejects the
  // whole write for that one id, so drop exactly those ids and keep the rest —
  // silently rewriting the entire route (or failing the sync) over a brand-new
  // model would be worse. They are named in the report so a catalog update can
  // pick them up.
  let catalogMissing = []
  if (config.mode === 'auto' && report.changed) {
    const write = async (candidate) => updateProviders(ctx, (next) => {
      next[config.provider] = candidate
      return next
    })
    // A schema rejection names ONE model at a time, so a catalog missing
    // several ids needs one retry per id: drop everything the error names,
    // write again, repeat until the write lands or nothing new is named.
    // (A single retry surfaced as "sync failed" whenever the catalog fell
    // behind by more than one model.)
    const dropped = new Set()
    for (let attempt = 0; ; attempt += 1) {
      try {
        await write(provider)
        break
      } catch (error) {
        const missing = missingCatalogIds(error).filter((id) => !dropped.has(id))
        if (missing.length === 0) throw error
        for (const id of missing) dropped.add(id)
        const kept = provider.models.filter((model) => !dropped.has(model.id))
        if (kept.length === 0) throw error
        catalogMissing = [...dropped]
        const repaired = missing.filter((id) => catalogRepair.added.includes(id))
        const hint = repaired.length === missing.length
          ? '已补写 pi-ai 目录，重启 DSH 后自动加入'
          : repaired.length === 0
            ? '更新 pi-ai 目录后下次同步会自动加入'
            : '部分已补写目录，重启 DSH 后加入；其余需更新 pi-ai 目录'
        report.warnings.push(`目录未收录、本轮跳过：${missing.join(', ')}（${hint}）`)
        provider = { ...provider, models: kept }
        if (attempt > 40) throw error
      }
    }
    written = true
  }

  const summary = {
    at,
    mode: config.mode,
    provider: config.provider,
    plan: config.plan,
    planSource: plan.source,
    planPriceUsd: plan.parsed.planPriceUsd,
    limitSource,
    live: liveIds.length,
    models: provider.models.length,
    probed,
    written,
    changed: report.changed,
    added: report.added.length,
    removed: report.removed.length,
    excluded: report.excluded.length,
    catalogMissing,
    catalogRepair: {
      skipped: catalogRepair.skipped,
      installs: catalogRepair.installs,
      added: catalogRepair.added,
      restartRequired: catalogRepair.restartRequired,
      errors: catalogRepair.errors,
    },
    warnings: report.warnings,
  }

  await writeReport(dir, { ...summary, report, provider })
  await writeCache(dir, {
    parsed: {
      planPriceUsd: plan.parsed.planPriceUsd,
      limits: Object.fromEntries(plan.parsed.limits),
      prices: Object.fromEntries(plan.parsed.prices),
    },
    parsedAt: plan.parsedAt,
    probes: Object.fromEntries(probes),
    probesAt,
  })
  await appendLog(dir, summary).catch(() => {})

  return { ...summary, report, provider }
}
