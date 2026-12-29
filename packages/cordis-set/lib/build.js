/**
 * Pure merge step: live ids + published limits + the route as it stands today
 * become the route that should stand tomorrow, plus a report saying exactly
 * what changed and why.
 *
 * Pure on purpose — no network, no settings — so every rule below is unit
 * testable, and so `dry-run` can produce the same report the writer would act on.
 */

import { MODEL_META } from './meta.js'
import { slugify } from './docs.js'

/** Matches the label suffix this plugin appends, so a re-run replaces it. */
const SUFFIX = / · (?:免费|\d+(?:\.\d+)?x)$/u

/** @param {number} value */
export function formatMultiplier(value) {
  const rounded = Math.round(value * 100) / 100
  return `${String(rounded)}x`
}

/**
 * Relative discount for one model: plan price divided by that model's monthly
 * allowance. $10 ÷ $100 = `0.1x` (you pay a tenth of list price).
 * @param {{ limitUsd: number | null, free: boolean } | undefined} limit
 * @param {number} planPriceUsd
 * @returns {string} suffix including the leading separator, or '' when unknown
 */
export function suffixFor(limit, planPriceUsd) {
  if (limit === undefined) return ''
  if (limit.free) return ' · 免费'
  if (limit.limitUsd === null || limit.limitUsd <= 0) return ''
  return ` · ${formatMultiplier(planPriceUsd / limit.limitUsd)}`
}

/**
 * @typedef {object} BuildInput
 * @property {Record<string, any> | undefined} current route as configured today
 * @property {string[]} liveIds ids the gateway currently advertises
 * @property {Map<string, { label: string, limitUsd: number | null, free: boolean }>} limits
 * @property {number} planPriceUsd
 * @property {Map<string, { status: string, detail?: string }>} [probes]
 * @property {{ provider: string, apiKeyEnv: string, apiBase: string, sessionHeader: string, manageRoute: boolean, defaultModel?: { provider?: string, model?: string } | null }} options
 */

/**
 * @param {BuildInput} input
 */
export function buildProvider(input) {
  const { current, liveIds, limits, planPriceUsd, probes = new Map(), options } = input
  const currentModels = new Map((current?.models ?? []).map(model => [model.id, model]))
  const defaultModel = options.defaultModel ?? null
  const protects = (id) => defaultModel?.provider === options.provider && defaultModel?.model === id

  const report = {
    provider: options.provider,
    planPriceUsd,
    added: [],
    removed: [],
    renamed: [],
    excluded: [],
    unlabeled: [],
    warnings: [],
    changed: false,
  }

  /** @type {Array<{ id: string, name: string, entry: Record<string, any>, limit: any }>} */
  const kept = []
  const live = new Set(liveIds)

  for (const id of liveIds) {
    const probe = probes.get(id)
    if (probe !== undefined && probe.status !== 'ok') {
      report.excluded.push({ id, status: probe.status, detail: probe.detail })
      continue
    }
    const limit = limits.get(id) ?? limits.get(slugify(id))
    const existing = currentModels.get(id)
    const base = baseName(existing, limit, id)
    const name = `${base}${suffixFor(limit, planPriceUsd)}`
    if (limit === undefined) report.unlabeled.push(id)
    const entry = { id, name, ...metadataFor(existing, id) }
    kept.push({ id, name, entry, limit })
  }

  // Models the account already had but the gateway no longer advertises.
  for (const [id, model] of currentModels) {
    if (live.has(id)) continue
    if (protects(id)) {
      const limit = limits.get(id) ?? limits.get(slugify(id))
      kept.push({ id, name: model.name, entry: { ...model }, limit })
      report.warnings.push(`保留默认模型 ${id}：网关当前未列出，删掉会让当前会话失去模型`)
      continue
    }
    report.removed.push({ id, name: model.name, reason: probes.get(id)?.status ?? 'not-in-live-list' })
  }

  // Reordering a route whose model set did not change would rewrite the user's
  // file for no semantic gain (and lose comments), so an unchanged set keeps
  // the authored order. Only a real addition/removal re-sorts canonically.
  const sameSet = currentModels.size === kept.length && kept.every((item) => currentModels.has(item.id))
  const ordered = sameSet
    ? (current?.models ?? []).map((model) => kept.find((item) => item.id === model.id)).filter((item) => item !== undefined)
    : [...kept].sort(compareEntries)

  for (const item of ordered) {
    const before = currentModels.get(item.id)
    if (before === undefined) {
      report.added.push({ id: item.id, name: item.name, limitUsd: item.limit?.limitUsd ?? null })
    } else if (before.name !== item.name) {
      report.renamed.push({ id: item.id, from: before.name, to: item.name })
    }
  }

  const provider = assembleRoute(current, ordered.map(item => item.entry), options)
  report.changed = JSON.stringify(provider) !== JSON.stringify(current ?? null)
  report.modelCount = provider.models.length
  return { provider, report }
}

/**
 * Keep a user's own label: strip the suffix this plugin owns, leave the base.
 * @param {Record<string, any> | undefined} existing
 * @param {{ label: string } | undefined} limit
 * @param {string} id
 */
function baseName(existing, limit, id) {
  if (typeof existing?.name === 'string' && existing.name.trim() !== '') {
    const stripped = existing.name.replace(SUFFIX, '').trim()
    if (stripped !== '') return stripped
  }
  if (limit !== undefined) return limit.label
  return id
}

/**
 * Everything but the label: an existing entry keeps what it declared (context
 * window, caps, modalities), a new one takes the published fallback.
 * @param {Record<string, any> | undefined} existing
 * @param {string} id
 */
function metadataFor(existing, id) {
  if (existing !== undefined) {
    const { id: _id, name: _name, ...rest } = existing
    return rest
  }
  return MODEL_META[id] === undefined ? {} : { ...MODEL_META[id] }
}

/**
 * Ordering: priced models first, best discount (largest allowance) on top,
 * then models whose limit the page no longer publishes, then free ones.
 * @param {{ limit: any, name: string }} a
 * @param {{ limit: any, name: string }} b
 */
function compareEntries(a, b) {
  const bucket = (item) => (item.limit === undefined ? 1 : item.limit.free === true ? 2 : 0)
  const left = bucket(a)
  const right = bucket(b)
  if (left !== right) return left - right
  if (left === 0) return b.limit.limitUsd - a.limit.limitUsd
  return a.name.localeCompare(b.name, 'en')
}

/**
 * @param {Record<string, any> | undefined} current
 * @param {Array<Record<string, any>>} models
 * @param {BuildInput['options']}
 */
function assembleRoute(current, models, options) {
  // Spread first: any route-level field this plugin does not own (timeouts,
  // reasoning defaults, image budgets…) survives the rewrite untouched.
  return {
    ...current,
    displayName: current?.displayName ?? 'OpenCode Go',
    apiKeyEnv: current?.apiKeyEnv ?? options.apiKeyEnv,
    ...routeProtocol(current, options),
    models,
  }
}

/**
 * The wire settings the route needs. Authored values win unless `manageRoute`
 * says this plugin owns them.
 * @param {Record<string, any> | undefined} current
 * @param {BuildInput['options']}
 */
function routeProtocol(current, options) {
  if (options.manageRoute) {
    return {
      api: 'openai-completions',
      baseURL: options.apiBase,
      headers: { 'x-opencode-session': 'dsh-opencode-go' },
    }
  }
  // Author only what the route already authored. A route-level `api` or
  // `baseURL` overrides EVERY catalog model's own protocol and endpoint, and a
  // Go route mixes three of them (chat completions, Anthropic messages, OpenAI
  // responses). Inventing defaults here would silently send Anthropic models to
  // an OpenAI URL, so an unauthored route stays unauthored and each entry keeps
  // whatever the installed catalog records for it.
  const authored = {}
  if (current?.api !== undefined) authored.api = current.api
  if (current?.baseURL !== undefined) authored.baseURL = current.baseURL
  if (current?.headers !== undefined) authored.headers = current.headers
  return authored
}
