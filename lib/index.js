/**
 * dsh-toolkit — 合并插件的 Host 半边。
 *
 * 四个功能各自保留原来的实现，分别位于 `lib/features/<name>/`：
 *   · cordis-set     — OpenCode Go 模型清单 / 额度同步（Host + settings 页）
 *   · token-board    — Token 吞吐看板（Host HTTP + Client 四个界面）
 *   · usage-summary  — 用量汇总（Host HTTP + Client 状态栏胶囊）
 *   · thinking-brain — 思考强度大脑滑块（只有 Client 半边）
 *
 * 本文件只做两件事：按每个 feature 自己的 `inject` 列表等待服务并调用其 `apply`；
 * 一个 feature 起不来不影响其它 feature。配置按小节传入：
 *
 *   config:
 *     cordisSet: { ... }      # 对应原 dsh-cordis-set 的 config
 *     tokenBoard: { ... }     # 对应原 dsh-token-board 的 config
 *     usageSummary: { ... }   # 对应原 dsh-usage-summary 的 config
 *
 * 原各插件都没有声明 schemastery Config（缺省值在各自代码里回退），这里同样不声明，
 * 由每个 feature 自己 normalize；不传小节时各 feature 使用自己的默认值。
 */
import * as cordisSet from './features/cordis-set/index.js'
import * as tokenBoard from './features/token-board/index.js'
import * as usageSummary from './features/usage-summary/index.js'

export const name = 'toolkit'

/** 不在这里声明必需服务：每个 feature 通过 ctx.inject(自己的依赖) 各自等待。 */
export const inject = []

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx cordis context
 * @param {Record<string, unknown>} [rawConfig] 按 feature 分小节的配置
 */
export function apply(ctx, rawConfig = {}) {
  const config = isRecord(rawConfig) ? rawConfig : {}
  const section = (key) => (isRecord(config[key]) ? config[key] : {})

  const report = (level, message) => {
    try {
      const logger = typeof ctx.logger === 'function' ? ctx.logger(name) : ctx.logger
      logger?.[level]?.(message)
    } catch {
      /* logging must never break activation */
    }
  }

  // DSH 的 HMR 事务用 AsyncLocalStorage 标记；在事务里 apply 的插件，其 setTimeout /
  // setInterval 会继承该标记。cordis-set 的自动同步会在定时器里调用 settings.update()，
  // 而配置写入会走 hmr.runExclusive，于是报 "HMR transactions cannot be nested" —— 只有
  // 「运行中启用插件」时才会发生（开机时 apply 不在事务里）。
  // 在调用 feature.apply 之前退出当前 HMR 上下文，feature 内创建的定时器便不再继承它。
  // hmr.executing 是 Hmr 的运行时属性（TS private），拿不到时退回直接 apply。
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

  const mount = (featureName, feature, featureConfig) => {
    const run = (scope) => {
      try {
        outsideHmrContext(() => feature.apply(scope, featureConfig))
      } catch (error) {
        report('warn', `[toolkit] ${featureName} failed to apply: ${error instanceof Error ? (error.stack || error.message) : String(error)}`)
      }
    }
    const deps = Array.isArray(feature.inject) ? feature.inject : []
    if (typeof ctx.inject === 'function') ctx.inject(deps, run)
    else run(ctx)
  }

  mount('cordis-set', cordisSet, section('cordisSet'))
  mount('token-board', tokenBoard, section('tokenBoard'))
  mount('usage-summary', usageSummary, section('usageSummary'))
}
