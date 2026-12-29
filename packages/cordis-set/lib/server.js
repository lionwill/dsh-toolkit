/**
 * Host half of the settings page: two endpoints the client button talks to.
 *
 *   GET  /cordis-set/v1/status  — the last run's summary (no side effects)
 *   POST /cordis-set/v1/sync     — run one sync now and return its summary
 *
 * Same-origin only (the web carrier authenticates the browser session), and a
 * single in-flight sync is shared: a double click cannot start two.
 */

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expandHome } from './config.js'
import { runOnce } from './sync.js'

export const API_PATH = '/cordis-set/v1'

/**
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} body
 */
function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(payload)
}

/** The wire shape the settings page renders; provider bodies stay on disk. */
function toWire(result) {
  if (result === undefined) return null
  const { report, provider: _provider, ...summary } = result
  return {
    ...summary,
    added: report?.added ?? [],
    removed: report?.removed ?? [],
    renamed: report?.renamed ?? [],
    excluded: report?.excluded ?? [],
    unlabeled: report?.unlabeled ?? [],
  }
}

export class SyncServer {
  /**
   * @param {any} ctx
   * @param {import('./config.js').DEFAULTS} config
   */
  constructor(ctx, config) {
    this.ctx = ctx
    this.config = config
    /** @type {Promise<any> | undefined} */
    this.inflight = undefined
  }

  get dir() {
    return expandHome(this.config.reportDir)
  }

  /** Last report written by any run, or undefined before the first one. */
  async readLast() {
    try {
      return JSON.parse(await readFile(join(this.dir, 'last-report.json'), 'utf8'))
    } catch {
      return undefined
    }
  }

  async status() {
    const last = await this.readLast()
    return {
      ok: true,
      mode: this.config.mode,
      provider: this.config.provider,
      plan: this.config.plan,
      probe: this.config.probe,
      running: this.inflight !== undefined,
      last: last === undefined
        ? null
        : {
            at: last.at,
            planSource: last.planSource,
            limitSource: last.limitSource,
            planPriceUsd: last.planPriceUsd,
            live: last.live,
            models: last.models,
            probed: last.probed,
            changed: last.changed,
            written: last.written,
            added: last.report?.added ?? [],
            removed: last.report?.removed ?? [],
            excluded: last.report?.excluded ?? [],
            warnings: last.warnings ?? [],
          },
    }
  }

  /** One sync, shared by every caller that arrives while it runs. */
  async sync() {
    if (this.inflight !== undefined) return this.inflight
    this.inflight = (async () => {
      try {
        const result = await runOnce(this.ctx, this.config)
        return { ok: true, result: toWire(result) }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      } finally {
        this.inflight = undefined
      }
    })()
    return this.inflight
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  async handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const path = url.pathname.startsWith(API_PATH) ? url.pathname.slice(API_PATH.length) || '/' : url.pathname
    try {
      if (req.method === 'GET' && path === '/status') return sendJson(res, 200, await this.status())
      if (req.method === 'POST' && path === '/sync') {
        const outcome = await this.sync()
        // A sync that failed is still a 200 with ok:false: the page shows the
        // message instead of a generic network error.
        return sendJson(res, 200, { ...outcome, status: await this.status() })
      }
      return sendJson(res, 404, { ok: false, error: `no route for ${String(req.method)} ${path}` })
    } catch (error) {
      return sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  }

  /**
   * @param {{ register: (options: any, label?: string) => () => void }} webServer
   */
  mount(webServer) {
    return webServer.register({
      kind: 'prefix',
      path: API_PATH,
      handler: (req, res) => void this.handle(req, res),
    }, 'cordis-set: sync status + manual trigger')
  }
}
