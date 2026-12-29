/** Small JSON cache so a restart never re-parses a broken page or re-probes. */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * @param {string} dir
 * @returns {Promise<any | undefined>}
 */
export async function readCache(dir) {
  try {
    return JSON.parse(await readFile(join(dir, 'cache.json'), 'utf8'))
  } catch {
    return undefined
  }
}

/**
 * @param {string} dir
 * @param {unknown} value
 */
export async function writeCache(dir, value) {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'cache.json'), `${JSON.stringify(value, undefined, 2)}\n`, 'utf8')
}

/**
 * Append one JSON line to the sync log and keep the file bounded by rotation.
 * @param {string} dir
 * @param {Record<string, unknown>} line
 */
export async function appendLog(dir, line) {
  await mkdir(dir, { recursive: true })
  await appendFileCapped(join(dir, 'sync.log'), `${JSON.stringify(line)}\n`)
}

/**
 * @param {string} file
 * @param {string} text
 */
async function appendFileCapped(file, text) {
  const { appendFile, stat } = await import('node:fs/promises')
  try {
    const info = await stat(file)
    if (info.size > 512 * 1024) {
      const { rename } = await import('node:fs/promises')
      await rename(file, `${file}.1`)
    }
  } catch {}
  await appendFile(file, text)
}

/**
 * @param {string} dir
 * @param {unknown} report
 */
export async function writeReport(dir, report) {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'last-report.json'), `${JSON.stringify(report, undefined, 2)}\n`, 'utf8')
}
