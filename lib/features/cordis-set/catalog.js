/**
 * Catalog self-heal.
 *
 * DSH pins @earendil-works/pi-ai and every dependency reinstall restores its
 * pristine model catalog, which drops the Go models added locally (the gateway
 * ships models faster than pi-ai releases). The plugin cannot widen the RUNNING
 * process view — pi-ai imports its catalog once at boot — but it can put the
 * missing entries on disk, so the NEXT start is already complete and the user
 * does not have to remember a manual step.
 *
 * Only additions: an id the live gateway advertises that the installed catalog
 * does not describe gets one entry under the protocol group the extras declare,
 * or OpenAI Chat Completions when nothing declares otherwise (Console translates
 * every text model to chat completions, so that guess always answers).
 * Removals stay in the standalone maintenance script: a stale catalog entry is
 * harmless, while deleting one a saved session still names would be destructive.
 */

import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** Where pi-ai keeps the Go catalog inside a checkout. */
const CATALOG_REL = 'node_modules/@earendil-works/pi-ai/dist/providers/data/opencode-go.json'

/** @param {string} file */
export function readJsonFile(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** Every model id a catalog document describes. */
export function catalogIds(catalog) {
  const ids = []
  for (const models of Object.values(catalog ?? {})) {
    for (const model of Object.values(models ?? {})) {
      if (typeof model?.id === 'string') ids.push(model.id)
    }
  }
  return ids
}

/**
 * Find the checkout that owns the running DSH installation.
 *
 * The host process starts in its checkout (that is how the CLI resolves the
 * profile), so cwd is the primary signal; argv[1] is walked upwards as a
 * second one, which survives a launch from another directory. An explicit
 * catalogCheckout always wins.
 * @param {string} [explicit]
 * @returns {string | undefined}
 */
export function discoverCheckout(explicit) {
  const candidates = []
  if (typeof explicit === 'string' && explicit !== '') candidates.push(explicit)
  candidates.push(process.cwd())
  const entry = process.argv[1]
  if (typeof entry === 'string' && entry !== '') {
    let dir = dirname(entry)
    for (let depth = 0; depth < 6 && dir !== dirname(dir); depth += 1) {
      candidates.push(dir)
      dir = dirname(dir)
    }
  }
  for (const candidate of candidates) {
    if (existsSync(join(candidate, 'node_modules', '.pnpm'))) return candidate
  }
  return undefined
}

/**
 * Every installed pi-ai package Go catalog under one checkout.
 *
 * .pnpm can hold several copies (one per peer-dependency hash); all of them
 * need the same additions, because whichever copy the host resolves at boot is
 * the one that decides which models the route can serve.
 * @param {string} checkout
 * @returns {string[]}
 */
export function catalogFiles(checkout) {
  const pnpmDir = join(checkout, 'node_modules', '.pnpm')
  if (!existsSync(pnpmDir)) return []
  const files = []
  for (const entry of readdirSync(pnpmDir)) {
    if (!entry.startsWith('@earendil-works+pi-ai@')) continue
    const file = join(pnpmDir, entry, CATALOG_REL)
    if (existsSync(file)) files.push(file)
  }
  return files.sort()
}

/**
 * Model metadata to write for an id the catalog does not describe.
 *
 * An explicit extras file wins; otherwise the entry claims chat completions at
 * the configured gateway, which Console accepts for every text model. Nothing
 * is invented about reasoning: a wrong thinkingLevelMap changes request shapes,
 * while omitting it only hides an effort menu.
 * @param {string} id
 * @param {Record<string, any>} extras
 * @param {string} apiBase
 */
export function entryFor(id, extras, apiBase) {
  if (extras[id] !== undefined) return extras[id]
  return {
    id,
    name: id,
    api: 'openai-completions',
    provider: 'opencode-go',
    baseUrl: apiBase,
    input: ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    compat: { supportsStore: false, supportsDeveloperRole: false, supportsStrictMode: true, maxTokensField: 'max_tokens' },
    contextWindow: 1_000_000,
    maxTokens: 131_072,
    type: 'chat',
  }
}

/** Replace a file in one step so a crash mid-write cannot leave broken JSON. */
function writeAtomic(file, text) {
  const tmp = file + '.tmp-' + String(process.pid)
  writeFileSync(tmp, text)
  renameSync(tmp, file)
}

/** @param {string | undefined} path @returns {Record<string, any>} */
export function readExtras(path) {
  if (typeof path !== 'string' || path === '') return {}
  const parsed = readJsonFile(path)
  return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
}

/**
 * Add every advertised-but-undescribed model to each installed catalog.
 *
 * The write is idempotent and atomic. Failures are reported, never thrown: a
 * read-only node_modules must not break a sync that would otherwise succeed.
 * @param {{
 *   checkout?: string,
 *   extras?: Record<string, any>,
 *   liveIds: readonly string[],
 *   apiBase: string,
 * }} input
 * @returns {{
 *   checkout?: string,
 *   installs: number,
 *   files: string[],
 *   added: string[],
 *   errors: string[],
 *   restartRequired: boolean,
 * }}
 */
export function repairCatalog(input) {
  const result = { checkout: input.checkout, installs: 0, files: [], added: [], errors: [], restartRequired: false }
  if (input.checkout === undefined) {
    result.errors.push('no checkout with node_modules/.pnpm found; set catalogCheckout to enable catalog self-heal')
    return result
  }
  const files = catalogFiles(input.checkout)
  result.installs = files.length
  if (files.length === 0) {
    result.errors.push('no @earendil-works/pi-ai install under ' + input.checkout + '/node_modules/.pnpm')
    return result
  }
  const extras = input.extras ?? {}
  for (const file of files) {
    let catalog
    try {
      catalog = readJsonFile(file)
    } catch (error) {
      result.errors.push(file + ': ' + String(error?.message ?? error))
      continue
    }
    const present = new Set(catalogIds(catalog))
    let changed = false
    for (const id of input.liveIds) {
      if (present.has(id)) continue
      const entry = entryFor(id, extras, input.apiBase)
      catalog[entry.api] ??= {}
      catalog[entry.api]['chat:' + id] = entry
      present.add(id)
      if (!result.added.includes(id)) result.added.push(id)
      changed = true
    }
    if (!changed) continue
    try {
      writeAtomic(file, JSON.stringify(catalog))
      result.files.push(file)
    } catch (error) {
      result.errors.push(file + ': ' + String(error?.message ?? error))
    }
  }
  result.restartRequired = result.files.length > 0
  return result
}
