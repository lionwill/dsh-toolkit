#!/usr/bin/env node
/**
 * dsh-toolkit — 把四个 feature 的 Client 半边合并成一个浏览器模块。
 *
 * 每个 feature 的 `client.js` 原本都是独立包：文件顶部用
 * `window.__ModuleLoader__.load({ id: '<原包名>', factory })` 注册自己。
 * 这里只把这次注册调用改成包内的 `__registerFeature(...)`，再按顺序拼进同一个
 * IIFE；最后由 `window.__ModuleLoader__.load({ id: 'dsh-toolkit', factory })`
 * 注册合并后的工厂：factory 里依次物化四个 feature，apply 里用
 * `ctx.inject(<该 feature 的 inject>, scope => apply(scope))` 逐个启动。
 *
 * 只替换每个文件里第一处 loader 调用（整个文件就是一个调用表达式），其余内容
 * 原样保留，方便直接对照 `lib/features/<name>/client.js`（即原仓库文件）。
 *
 * 用法：node lib/build-client.mjs   （或 npm run build:client）
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

/** 合并顺序与每个 feature 原本 export 的 inject（客户端服务名）。 */
const FEATURES = [
  { id: 'dsh-token-board', name: 'token-board', file: 'lib/features/token-board/client.js', deps: ['slots', 'layout'] },
  { id: 'dsh-usage-summary', name: 'usage-summary', file: 'lib/features/usage-summary/client.js', deps: ['slots'] },
  { id: 'dsh-cordis-set', name: 'cordis-set', file: 'lib/features/cordis-set/client.js', deps: ['slots'] },
  { id: 'dsh-plugin-thinking-brain', name: 'thinking-brain', file: 'lib/features/thinking-brain/client.js', deps: ['slots', 'locale'] },
]

const LOADER_CALL = 'window.__ModuleLoader__.load('
const PACKAGE_ID = 'dsh-toolkit'

const embedded = []
for (const feature of FEATURES) {
  const path = join(root, feature.file)
  const source = await readFile(path, 'utf8')
  if (!source.includes(`id: '${feature.id}'`)) {
    throw new Error(`${feature.file}: 没有找到 ${feature.id} 的注册 id`)
  }
  const at = source.indexOf(LOADER_CALL)
  if (at < 0) throw new Error(`${feature.file}: 没有找到 ${LOADER_CALL} 调用`)
  const transformed = source.slice(0, at) + '__registerFeature(' + source.slice(at + LOADER_CALL.length)
  if (transformed.includes(LOADER_CALL)) {
    throw new Error(`${feature.file}: 仍包含未改写的 ${LOADER_CALL}（是否出现第二处注册？）`)
  }
  embedded.push({ feature, text: transformed.trimEnd() })
}

const header = `/**
 * dsh-toolkit — 合并后的 Client 半边。
 *
 * 本文件由 \`lib/build-client.mjs\` 生成，请勿手改；要改某个功能，改对应的
 * \`lib/features/<name>/client.js\`（即原插件的 client.js），然后重新运行：
 *
 *   node lib/build-client.mjs
 *
 * 四个功能各自注册的槽位：
 *   · token-board     sidebar.footer.action / sidebar.session.row.hover /
 *                     conversation.session.header.actions / main(key: token-board-stats)
 *   · usage-summary   conversation.composer.dock
 *   · cordis-set      settings.section
 *   · thinking-brain  conversation.input.right
 */
(function () {
  'use strict'

  /** feature 工厂；每个 feature 的 client.js 调用这里，而不是全局 loader。 */
  const __features = []
  function __registerFeature(definition) {
    __features.push(definition)
  }
`

const sections = embedded.map(({ feature, text }) => [
  '',
  '  // ==========================================================================',
  `  // feature: ${feature.name}  (来自 lib/features/${feature.name}/client.js，仅改写 loader 调用)`,
  '  // ==========================================================================',
  text,
].join('\n')).join('\n')

const trailer = `
  // ==========================================================================
  // dsh-toolkit 的合并入口：物化四个 feature，再逐个等待各自的服务依赖并启动
  // ==========================================================================
  window.__ModuleLoader__.load({
    id: '${PACKAGE_ID}',
    factory: (require) => {
      const module = { exports: {} }
      const exports = module.exports

      // 每个 feature 的 exports：{ apply, inject, … }
      const built = {}
      for (const definition of __features) built[definition.id] = definition.factory(require)

      const features = [
${FEATURES.map((feature) => `        { name: '${feature.name}', built: built['${feature.id}'], deps: ${JSON.stringify(feature.deps)} },`).join('\n')}
      ]

      const report = (level, message) => {
        try {
          const target = typeof console !== 'undefined' ? console : undefined
          target?.[level]?.(message)
        } catch {}
      }

      exports.apply = (ctx) => {
        for (const feature of features) {
          const run = (scope) => {
            try {
              feature.built.apply(scope)
            } catch (error) {
              report('error', '[dsh-toolkit] ' + feature.name + ' failed to apply: ' + (error instanceof Error ? (error.stack || error.message) : String(error)))
            }
          }
          // 每个 feature 自己等依赖：缺一个服务只跳过该功能，不拖垮整个插件。
          if (typeof ctx.inject === 'function') ctx.inject(feature.deps, run)
          else run(ctx)
        }
      }

      // 不在这里声明必需服务：各 feature 通过 ctx.inject(自己的依赖) 各自等待。
      exports.inject = []

      return module.exports
    },
  })
})()
`

const output = header + (sections.length > 0 ? sections + '\n' : '') + trailer
await writeFile(join(root, 'lib/client.js'), output)
const bytes = Buffer.byteLength(output)
console.log(`[dsh-toolkit] built lib/client.js (${(bytes / 1024).toFixed(1)} KiB) from ${FEATURES.length} features`)
