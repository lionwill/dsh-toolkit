/**
 * The only place this plugin touches configuration.
 *
 * Writes go through the `settings` service — the same seam the Models page uses
 * — so the plugin gets schema validation and revision conflict detection for
 * free, and never races a GUI edit by rewriting a YAML file underneath it.
 */

const NAMESPACE = 'llm-pi-ai'

/**
 * @param {any} ctx
 * @param {string} ns
 */
function descriptor(ctx, ns) {
  const found = ctx.settings.describe().find((row) => row.ns === ns)
  if (found === undefined) throw new Error(`settings entry "${ns}" is not available in this profile`)
  return found
}

/**
 * @param {any} ctx
 * @returns {{ providers: Record<string, any>, revision: number }}
 */
export function readProviders(ctx) {
  const row = descriptor(ctx, NAMESPACE)
  const providers = row.value?.providers
  if (providers === null || typeof providers !== 'object' || Array.isArray(providers)) {
    throw new Error(`settings entry "${NAMESPACE}" exposes no providers dict`)
  }
  return { providers, revision: row.revision }
}

/**
 * @param {any} ctx
 * @returns {{ provider?: string, model?: string } | null}
 */
export function readDefaultModel(ctx) {
  try {
    const row = descriptor(ctx, 'agent-default-model')
    const value = row.value ?? {}
    return { provider: value.provider, model: value.model }
  } catch {
    return null
  }
}

/**
 * Apply a pure change to the providers dict, retrying once if a concurrent
 * edit bumped the revision between the read and the write.
 *
 * @param {any} ctx
 * @param {(providers: Record<string, any>) => Record<string, any>} change
 * @param {{ retries?: number }} [options]
 * @returns {Promise<{ written: boolean, revision?: number }>}
 */
export async function updateProviders(ctx, change, options = {}) {
  const retries = options.retries ?? 1
  for (let attempt = 0; ; attempt += 1) {
    const { providers, revision } = readProviders(ctx)
    const next = change(structuredClone(providers))
    if (JSON.stringify(next) === JSON.stringify(providers)) return { written: false, revision }
    try {
      await ctx.settings.update(NAMESPACE, { providers: next }, revision)
      return { written: true, revision }
    } catch (error) {
      const conflict = error?.code === 'SETTINGS_CONFLICT' || error?.name === 'SettingsConflictError'
      if (!conflict || attempt >= retries) throw error
    }
  }
}
