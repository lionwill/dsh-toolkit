/**
 * Parser for the published Go plan page.
 *
 * The page still server-renders the plan price table, so this stays a
 * deterministic HTML-regex parser: no browser, no JS execution, no model.
 * The per-model limit table was removed in the 2026-11 docs refresh; the
 * gateway's `go.monthly_usage` is authoritative now, and `parseLimits` /
 * `parsePage` remain as a legacy fallback for gateways that lack it.
 */

/** Plan ids as they appear in `data-plan-panel`. */
export const PLANS = /** @type {const} */ (['go', 'go-plus', 'go-teams'])

/**
 * Labels whose slug does not equal the model id. Kept deliberately tiny: the
 * docs write "Claude Haiku 5.5" while the gateway publishes `claude-haiku-5-5`.
 */
export const ID_ALIASES = { 'claude-haiku-5.5': 'claude-haiku-5-5' }

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }

/** @param {string} value */
function decodeEntities(value) {
  return value.replace(/&(#?\w+);/gu, (match, name) => ENTITIES[name] ?? match)
}

/** Visible text of one HTML fragment, entities decoded, whitespace collapsed. */
export function textOf(html) {
  return decodeEntities(html.replace(/<[^>]*>/gu, ' ')).replace(/\s+/gu, ' ').trim()
}

/** @param {string} html */
function rowsOf(html) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gu)]
    .map(match => [...match[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gu)].map(cell => cell[1]))
    .filter(cells => cells.length > 0)
}

/**
 * Canonical display name: drop the tier/peak qualifiers the docs append
 * ("(Off-Peak)", "(≤ 256K tokens)", "(50% off)") that no model id carries.
 * @param {string} label
 */
export function cleanLabel(label) {
  let value = textOf(label)
  for (let index = 0; index < 4; index += 1) {
    const next = value.replace(/\s*\([^)]*\)\s*$/u, '').trim()
    if (next === value) break
    value = next
  }
  return value
}

/**
 * Model id a docs label maps to: lowercase, punctuation collapsed to dashes.
 * @param {string} label
 * @returns {string}
 */
export function slugify(label) {
  return cleanLabel(label)
    .toLowerCase()
    .replace(/&/gu, ' and ')
    .replace(/[^a-z0-9.\-]+/gu, '-')
    .replace(/-+/gu, '-')
    .replace(/^-|-$/gu, '')
}

/**
 * Model id for one published label: the slug, corrected by {@link ID_ALIASES}
 * where the docs and the gateway disagree.
 * @param {string} label
 * @returns {string}
 */
export function modelIdFor(label) {
  const slug = slugify(label)
  return ID_ALIASES[slug] ?? slug
}

/**
 * Monthly-plan prices from the "Plan | Price | Included usage" table.
 * @param {string} html
 * @returns {Map<string, number>} plan id → price in USD per month
 */
export function parsePlanPrices(html) {
  const prices = new Map()
  for (const cells of rowsOf(html)) {
    const plan = textOf(cells[0] ?? '')
    const price = textOf(cells[1] ?? '')
    const key = plan.toLowerCase().replace(/\s+/gu, '-')
    if (!PLANS.includes(/** @type {any} */ (key))) continue
    const match = /\$(\d+(?:\.\d+)?)\s*\/\s*(?:member\/)?month/iu.exec(price)
    if (match === null) continue
    prices.set(key, Number(match[1]))
  }
  return prices
}

/**
 * One plan's usage-limit table.
 *
 * Rows repeat a model for tiers and peak/off-peak windows; they resolve to the
 * same id, so entries are merged by slug. When the published limits disagree,
 * the smaller one wins — a discount label must never promise more than the
 * account can actually spend.
 *
 * @param {string} html
 * @param {string} [plan]
 * @param {{ minRows?: number }} [options] sanity floor; production keeps the default
 * @returns {{ rows: Array<{ label: string, id: string, limitUsd: number | null, free: boolean }>, byId: Map<string, { label: string, limitUsd: number | null, free: boolean }> }}
 */
export function parseLimits(html, plan = 'go', options = {}) {
  if (!PLANS.includes(/** @type {any} */ (plan))) throw new Error(`unknown plan "${plan}"`)
  const marker = `data-plan-panel="${plan}"`
  const start = html.indexOf(marker)
  if (start === -1) throw new Error(`plan panel "${plan}" not found in the page`)
  const tail = html.slice(start + marker.length)
  const nextPanel = tail.indexOf('data-plan-panel="')
  const panel = nextPanel === -1 ? tail : tail.slice(0, nextPanel)
  const body = /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/u.exec(panel)
  if (body === null) throw new Error(`plan panel "${plan}" has no table body`)

  const rows = []
  const byId = new Map()
  for (const cells of rowsOf(body[1])) {
    const label = cleanLabel(cells[0] ?? '')
    if (label === '' || /^model$/iu.test(label)) continue
    const limitCell = cells[cells.length - 1] ?? ''
    const free = /Unlimited/iu.test(limitCell)
    const usd = /\$(\d+(?:\.\d+)?)/u.exec(textOf(limitCell))
    const limitUsd = free ? null : usd === null ? null : Number(usd[1])
    if (!free && limitUsd === null) continue
    const id = modelIdFor(label)
    if (id === '') continue

    const previous = byId.get(id)
    if (previous === undefined) {
      const entry = { label, limitUsd, free }
      byId.set(id, entry)
      rows.push({ id, ...entry })
    } else if (previous.limitUsd !== null && limitUsd !== null) {
      previous.limitUsd = Math.min(previous.limitUsd, limitUsd)
    }
  }

  const minRows = options.minRows ?? 10
  if (rows.length < minRows) throw new Error(`plan panel "${plan}" yielded only ${rows.length} limit rows; the page layout changed`)
  return { rows, byId }
}

/**
 * Everything the plugin needs from one page fetch.
 * @param {string} html
 * @param {string} [plan]
 */
export function parsePage(html, plan = 'go') {
  const prices = parsePlanPrices(html)
  const { byId } = parseLimits(html, plan)
  const priceUsd = prices.get(plan) ?? null
  if (priceUsd === null) throw new Error(`plan price for "${plan}" not found; the page layout changed`)
  return { prices, limits: byId, planPriceUsd: priceUsd }
}
