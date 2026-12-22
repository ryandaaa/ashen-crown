import assert from 'node:assert/strict'
import { readFileSync, createReadStream, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const html = readFileSync(resolve(root, 'Ashen-Crown.html'), 'utf8')
const marker = '/play/ashen-crown/'
const ct = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const seen = []
const server = createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname
  seen.push(pathname)
  if (!pathname.startsWith(marker)) return res.writeHead(404).end()
  const filename = resolve(root, pathname.slice(marker.length) || 'index.html')
  if (!filename.startsWith(resolve(root) + sep) || !existsSync(filename))
    return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': ct[extname(filename)] || 'application/octet-stream' })
  createReadStream(filename).pipe(res)
})
const exe =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath: exe })
try {
  assert.ok(html.includes('data:font/woff2;base64,'))
  await new Promise((ok, bad) => server.once('error', bad).listen(0, '127.0.0.1', ok))
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    acceptDownloads: true,
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const timeout = Math.max(8500, Number(process.env.ASHEN_BROWSER_TIMEOUT) || 0)
  page.setDefaultTimeout(timeout)
  page.setDefaultNavigationTimeout(timeout)
  await page.goto('http://127.0.0.1:' + server.address().port + marker)
  await page.waitForSelector('#hud')
  await page.locator('#pause').click()
  await page.getByRole('button', { name: 'Journey & saves' }).click()
  await page.waitForSelector('#journey[open]')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export checkpoint' }).click()
  assert.equal((await download).suggestedFilename(), 'Ashen-Crown-checkpoint.json')
  const backup = JSON.stringify({
    game: 'ashen-crown',
    version: 1,
    save: { campaign: { chapter: 4, beat: 5, layout: 2 }, journey: { chapters: { 4: 123 } } },
  })
  await page.locator('#savePicker').setInputFiles({
    name: 'checkpoint.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backup),
  })
  await page.getByRole('button', { name: 'Keep current checkpoint' }).click()
  assert.match(await page.locator('#journeyCheckpoint').textContent(), /King’s Road/)
  await page.locator('#savePicker').setInputFiles({
    name: 'checkpoint.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backup),
  })
  await page.getByRole('button', { name: 'Replace checkpoint' }).click()
  assert.match(await page.locator('#mission strong').textContent(), /The One Ship/)
  await page.reload()
  await page.waitForSelector('#hud')
  assert.match(await page.locator('#mission span').textContent(), /pump handle/)
  assert.ok(seen.some((p) => p.startsWith(marker + 'art/')))
  assert.ok(seen.some((p) => p.startsWith(marker + 'assets/') && p.endsWith('.woff2')))
  assert.ok(
    seen.every((p) => p.startsWith(marker)),
    'assets remain inside the hosting subdirectory',
  )
  assert.deepEqual(errors, [])
  await page.close()
  // The production web package uses exactly the same inline worker as the
  // standalone build. Exercise it at the nested hosting path, not only file://.
  const portal = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  portal.setDefaultTimeout(timeout)
  portal.setDefaultNavigationTimeout(timeout)
  portal.on('pageerror', err => errors.push(err.message))
  await portal.addInitScript(() => {
    localStorage.setItem('ashen-v1', JSON.stringify({
      x: 1260, y: 0, cleared: true, finished: true, woodsStage: 'complete',
    }))
    const NativeWorker = window.Worker
    window.__hostedTerrainResults = []
    window.Worker = class extends NativeWorker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data }) => {
          if (!data.progress) window.__hostedTerrainResults.push({ area: data.area, bitmap: !!data.bitmap })
        })
      }
    }
  })
  await portal.goto('http://127.0.0.1:' + server.address().port + marker)
  await portal.waitForSelector('#hud')
  assert.deepEqual(await portal.evaluate(() => window.__hostedTerrainResults), [])
  await portal.tap('#interact')
  await portal.waitForFunction(() => document.querySelector('#location span').textContent === 'Whispering Woods' &&
    !document.querySelector('#hud').hidden)
  assert.deepEqual(await portal.evaluate(() => window.__hostedTerrainResults), [{ area: 'woods', bitmap: true }])
  assert.equal((await portal.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))).woods, true)
  assert.ok(seen.every(p => p.startsWith(marker)), 'portal assets remain inside hosting subdirectory')
  assert.deepEqual(errors, [])
  await portal.close()
  console.log(
    'Nested-path release, offline fonts, mobile UI, backup export, cancel, import, persisted resume and cold portal worker passed.',
  )
} finally {
  server.close()
  await browser.close()
}
