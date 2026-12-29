/**
 * dsh-cordis-set — client half.
 *
 * Adds one page to the settings dialog ("OpenCode Go 同步"): the last run's
 * summary plus a button that triggers a sync right now, so the plugin can be
 * driven without a terminal.
 *
 * Data comes from the host half's same-origin endpoints:
 *   GET  /cordis-set/v1/status
 *   POST /cordis-set/v1/sync
 */
window.__ModuleLoader__.load({
  id: 'dsh-cordis-set',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports

    const react = require('react')
    const h = react.createElement

    const inject = ['slots']
    const API = '/cordis-set/v1'

    const T = {
      label: 'OpenCode Go 同步',
      title: 'OpenCode Go 同步',
      desc: '启动时自动核对线上模型清单与官方额度（优先取网关的 go.monthly_usage），把「相对折扣」写进模型名。下面的按钮会立刻跑一次，不用重启、不用命令行。',
      lastAt: '上次运行',
      lastSync: '最近同步',
      result: '结果',
      models: '模型',
      source: '额度来源',
      excluded: '排除',
      probed: '本轮探测',
      never: '还没有运行过',
      written: '已写入配置',
      diffOnly: '检测到差异，dry-run 未写入',
      unchanged: '与线上一致，无需改动',
      sync: '立即同步',
      syncing: '同步中…',
      hint: '同步会先探测配置里还没有的模型，通常几秒；结果同时写入 ~/.dsh/cache/dsh-cordis-set/。',
      dryRun: '当前为 dry-run：只出报告，不改配置。',
      auto: '当前为 auto：检测到差异会直接写回配置。',
      added: '新增',
      addedModels: (count) => `新增 ${String(count)} 个模型`,
      removed: '移除',
      failed: '同步失败',
      sourceLive: '实时抓取',
      sourceCache: '本地缓存',
      sourceStale: '缓存（页面不可用）',
      sourceGateway: 'OpenCode 网关（monthly_usage）',
      sourcePage: '官方文档页',
      sourceNone: '未取得',
    }

    const SOURCE = { live: T.sourceLive, cache: T.sourceCache, 'stale-cache': T.sourceStale }
    const LIMIT_SOURCE = { gateway: T.sourceGateway, page: T.sourcePage, cache: T.sourceCache, none: T.sourceNone }

    /** "3 分钟前" / "11-09 10:20" — the settings page never renders a raw ISO stamp. */
    function when(iso) {
      const at = Date.parse(iso)
      if (!Number.isFinite(at)) return '—'
      const delta = Date.now() - at
      if (delta < 60_000) return '刚刚'
      if (delta < 3_600_000) return `${String(Math.round(delta / 60_000))} 分钟前`
      if (delta < 86_400_000) return `${String(Math.round(delta / 3_600_000))} 小时前`
      const date = new Date(at)
      const pad = (value) => String(value).padStart(2, '0')
      return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    /** "2026-11-09 10:42:05" — wall-clock stamp for the persistent sync footer. */
    function exact(iso) {
      const at = Date.parse(iso)
      if (!Number.isFinite(at)) return '—'
      const date = new Date(at)
      const pad = (value) => String(value).padStart(2, '0')
      return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
        + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function outcome(last) {
      if (last === null || last === undefined) return T.never
      if (last.written) return T.written
      if (last.changed) return T.diffOnly
      return T.unchanged
    }

    function row(key, label, value) {
      return h('div', { className: 'dcs-row', key }, [
        h('span', { className: 'dcs-k', key: 'k' }, label),
        h('span', { className: 'dcs-v', key: 'v' }, value),
      ])
    }

    function Section() {
      const [status, setStatus] = react.useState(null)
      const [busy, setBusy] = react.useState(false)
      const [error, setError] = react.useState(null)

      const load = react.useCallback(async () => {
        try {
          const response = await fetch(`${API}/status`, { headers: { accept: 'application/json' } })
          if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
          setStatus(await response.json())
          setError(null)
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason))
        }
      }, [])

      react.useEffect(() => {
        void load()
      }, [load])

      const syncNow = react.useCallback(async () => {
        setBusy(true)
        setError(null)
        try {
          const response = await fetch(`${API}/sync`, {
            method: 'POST',
            headers: { accept: 'application/json' },
          })
          const body = await response.json()
          if (body.status !== undefined) setStatus(body.status)
          if (body.ok !== true) setError(body.error ?? T.failed)
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason))
        } finally {
          setBusy(false)
        }
      }, [])

      const last = status?.last ?? null
      const mode = status?.mode ?? 'dry-run'

      return h('div', { className: 'dcs-root' }, [
        h('div', { className: 'dcs-title', key: 'title' }, T.title),
        h('div', { className: 'dcs-desc', key: 'desc' }, T.desc),

        h('div', { className: 'dcs-card', key: 'card' }, [
          row('last', T.lastAt, last === null ? T.never : when(last.at)),
          row('result', T.result, outcome(last)),
          last === null ? null : row(
            'models',
            T.models,
            `${String(last.models)} / ${String(last.live)}${last.excluded.length > 0 ? `（排除 ${String(last.excluded.length)}）` : ''}`,
          ),
          last === null ? null : row('source', T.source, LIMIT_SOURCE[last.limitSource] ?? SOURCE[last.planSource] ?? last.planSource),
          last === null ? null : row('probed', T.probed, `${String(last.probed)} 个`),
        ]),

        last !== null && status?.mode === 'dry-run'
          ? h('div', { className: 'dcs-note', key: 'mode' }, T.dryRun)
          : status?.mode === 'auto'
            ? h('div', { className: 'dcs-note', key: 'mode' }, T.auto)
            : null,

        last === null || last.added.length === 0
          ? null
          : h('div', { className: 'dcs-group', key: 'added' }, [
              h('div', { className: 'dcs-k', key: 'k' }, `${T.added} ${String(last.added.length)}`),
              h('ul', { className: 'dcs-list', key: 'l' }, last.added.map((item) => h('li', { key: item.id }, `${item.id} → ${item.name}`))),
            ]),

        last === null || last.removed.length === 0
          ? null
          : h('div', { className: 'dcs-group', key: 'removed' }, [
              h('div', { className: 'dcs-k', key: 'k' }, `${T.removed} ${String(last.removed.length)}`),
              h('ul', { className: 'dcs-list', key: 'l' }, last.removed.map((item) => h('li', { key: item.id }, item.id))),
            ]),

        error === null ? null : h('div', { className: 'dcs-err', key: 'err' }, `${T.failed}：${error}`),

        h('div', { className: 'dcs-actions', key: 'actions' }, [
          h('button', {
            key: 'go',
            type: 'button',
            className: 'dcs-btn primary',
            disabled: busy,
            onClick: syncNow,
          }, busy ? T.syncing : T.sync),
          h('span', { key: 'hint', className: 'dcs-hint' }, T.hint),
        ]),

        h('div', { className: 'dcs-foot', key: 'foot' }, [
          h('span', { key: 'at', className: 'dcs-foot-at' }, `${T.lastSync}：${last === null ? T.never : exact(last.at)}`),
          h('span', { key: 'sep', className: 'dcs-foot-sep', 'aria-hidden': 'true' }, '·'),
          h('span', { key: 'added', className: 'dcs-foot-added' }, T.addedModels(last === null ? 0 : last.added.length)),
        ]),
      ])
    }

    const CSS = `
.dcs-root { display: flex; flex-direction: column; gap: 14px; font-size: 13px; line-height: 1.5; }
.dcs-title { font-size: 15px; font-weight: 600; }
.dcs-desc { opacity: .72; max-width: 62ch; }
.dcs-card { display: grid; gap: 8px; padding: 12px 14px; border-radius: 10px;
  border: 1px solid color-mix(in oklab, currentColor 14%, transparent); }
.dcs-row { display: grid; grid-template-columns: 76px 1fr; gap: 12px; align-items: baseline; }
.dcs-k { opacity: .6; }
.dcs-v { font-variant-numeric: tabular-nums; }
.dcs-note { opacity: .72; font-size: 12px; }
.dcs-group { display: grid; gap: 4px; }
.dcs-list { margin: 0; padding-left: 18px; }
.dcs-err { color: #e5484d; }
.dcs-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.dcs-btn { font: inherit; padding: 7px 14px; border-radius: 8px; cursor: pointer;
  color: inherit; border: 1px solid color-mix(in oklab, currentColor 22%, transparent);
  background: color-mix(in oklab, currentColor 8%, transparent); }
.dcs-btn:hover:not(:disabled) { background: color-mix(in oklab, currentColor 14%, transparent); }
.dcs-btn:disabled { opacity: .55; cursor: default; }
.dcs-btn.primary { border-color: color-mix(in oklab, #3b82f6 50%, transparent);
  background: color-mix(in oklab, #3b82f6 22%, transparent); }
.dcs-hint { opacity: .55; font-size: 12px; max-width: 52ch; }
.dcs-foot { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px;
  font-size: 12px; opacity: .62; font-variant-numeric: tabular-nums; }
.dcs-foot-sep { opacity: .6; }
`

    function apply(ctx) {
      const style = document.createElement('style')
      style.dataset.plugin = 'dsh-cordis-set'
      style.textContent = CSS
      document.head.appendChild(style)
      ctx.effect(() => () => {
        style.remove()
      }, 'cordis-set: styles')

      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'cordis-set',
        order: 60,
        label: T.label,
      }, Section))
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})
