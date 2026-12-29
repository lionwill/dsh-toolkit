/**
 * dsh-cordis-set — host half.
 *
 * On startup (and optionally on an interval) it reads the live OpenCode Go
 * model catalog (which now carries `go.monthly_usage`, the per-plan monthly
 * allowance), the published plan price and the current `llm-pi-ai` route,
 * then either reports the difference or writes it back.
 *
 * Everything here is deterministic: HTTP, a regex table parser and arithmetic.
 * No model is called anywhere in this plugin.
 *
 * Three ways to run one sync:
 *   · the startup timer (default: 3 s after mount)
 *   · `touch <reportDir>/run`
 *   · the "立即同步" button on the plugin's settings page
 *
 * Modes:
 *   off      — do nothing
 *   dry-run  — compute + log the diff, never write        (default)
 *   auto     — write the route back through `ctx.settings`
 */

import { watch } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { expandHome, normalizeConfig } from './config.js'
import { SyncServer } from './server.js'

export const name = 'cordis-set'

/** Services that must be mounted before this plugin applies. */
export const inject = ['credentials', 'settings']

/**
 * @param {any} ctx cordis context
 * @param {Record<string, unknown>} [rawConfig]
 */
export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  if (config.mode === 'off') return

  const server = new SyncServer(ctx, config)

  // cordis exposes a callable logger service: ctx.logger('name').info(...)
  // prints with a `[name]` prefix. Tolerate a plain logger object too.
  const report = (level, message) => {
    try {
      const logger = typeof ctx.logger === 'function' ? ctx.logger(name) : ctx.logger
      logger?.[level]?.(message)
    } catch {}
  }

  // fs.watch fires more than once for a single file creation, and a slow sync
  // must not overlap the next tick: one run per window, first wins.
  let lastRunAt = 0
  const run = () => {
    const now = Date.now()
    if (now - lastRunAt < 1_000) return
    lastRunAt = now
    void server.sync().then((outcome) => {
      if (outcome.ok !== true) {
        report('warn', `sync failed: ${String(outcome.error)}`)
        return
      }
      const result = outcome.result
      const tag = result.written ? 'wrote' : result.changed ? 'diff-only' : 'no-change'
      report(
        'info',
        `${tag} · ${String(result.models)} models · +${String(result.added.length)} -${String(result.removed.length)}`
        + ` · excluded ${String(result.excluded.length)} · plan ${String(result.planSource)}`,
      )
    })
  }

  // DSH 的 HMR 事务用 AsyncLocalStorage 标记；运行中启用本插件（Plugins 重开 / 重载）时，
  // 在事务里创建的 setTimeout 会继承该标记，之后自动同步的 settings.update() 会走
  // hmr.runExclusive 并报 "HMR transactions cannot be nested"。这里在创建定时器前退出
  // 当前 HMR 上下文，让定时任务不再继承它；开机启动时本就不在事务里，exit 等价于直接调用。
  // hmr.executing 是 Hmr 的运行时属性（TS private），拿不到时退回直接执行。
  const outsideHmrContext = (fn) => {
    let hmr
    try {
      hmr = typeof ctx.get === 'function' ? ctx.get('hmr') : undefined
    } catch {
      hmr = undefined
    }
    const als = hmr === null || hmr === undefined ? undefined : hmr.executing
    if (als !== null && als !== undefined && typeof als.exit === 'function') {
      try {
        return als.exit(fn)
      } catch {
        /* fall through to a plain call */
      }
    }
    return fn()
  }

  ctx.effect(() => outsideHmrContext(() => {
    const first = setTimeout(run, config.startupDelayMs)
    const timer = config.intervalMs > 0 ? setInterval(run, config.intervalMs) : undefined

    // Manual trigger without a restart: `touch <reportDir>/run`.
    let watcher
    if (config.triggerFile !== '') {
      const dir = expandHome(config.reportDir)
      const target = join(dir, config.triggerFile)
      void mkdir(dir, { recursive: true })
        .then(() => {
          // persistent:false — a watcher must never hold the host process open.
          watcher = watch(dir, { persistent: false }, (_event, filename) => {
            if (filename !== config.triggerFile) return
            void rm(target, { force: true }).then(run, run)
          })
        })
        .catch(() => {})
    }

    return () => {
      clearTimeout(first)
      if (timer !== undefined) clearInterval(timer)
      watcher?.close()
    }
  }), 'cordis-set: timer + trigger watcher')

  // The settings page's button and status line. Optional: a profile without a
  // web server still gets the timer and the touch trigger.
  const mount = (scope) => scope.effect(() => server.mount(scope.webServer), 'cordis-set: settings endpoints')
  if (typeof ctx.inject === 'function') ctx.inject(['webServer'], mount)
  else if (ctx.webServer !== undefined) mount(ctx)
}

export { runOnce } from './sync.js'
export { SyncServer } from './server.js'
export { normalizeConfig } from './config.js'
export { buildProvider, suffixFor, formatMultiplier } from './build.js'
export { parsePage, parseLimits, parsePlanPrices, slugify, cleanLabel, modelIdFor } from './docs.js'
export { catalogFiles, catalogIds, discoverCheckout, entryFor, readExtras, repairCatalog } from './catalog.js'
