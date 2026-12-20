import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { VAULT_FLOOR, spanGeometry } from '../src/vaultFloor.js'
import { CAMPAIGN } from '../src/campaignData.js'
import { pathY } from '../src/campaign.js'

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    if (window.name !== 'ash-embers-seeded') {
      window.name = 'ash-embers-seeded'
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({ campaign: { chapter: 7, layout: 2, beat: 7 } }),
      )
    }
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (this.canvas.isConnected && rx === 22 && ry === 8)
        window.emberWalker = { x, y }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  })
  const waitMission = (text) =>
    page.waitForFunction(
      (s) => document.querySelector('#mission span')?.textContent.includes(s),
      text,
    )
  const mission = page.locator('#mission span')
  const interact = page.locator('#interact')
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await waitMission('first gold chute')
  await page.waitForFunction(() => !!window.emberWalker)
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  const walk = async (p, stops) => {
    for (let i = 0; i < 100; i++) {
      if (await stops()) return
      const a = await page.evaluate(() => window.emberWalker)
      const dx = p.x - a.x,
        dy = p.y - a.y
      const x = Math.abs(dx) > 5 && Math.abs(dx) >= Math.abs(dy) * 0.47
      const y = Math.abs(dy) > 5 && Math.abs(dy) >= Math.abs(dx) * 0.47
      const keys = [
        ...(x ? [dx > 0 ? 'd' : 'a'] : []),
        ...(y ? [dy > 0 ? 's' : 'w'] : []),
      ]
      for (const key of keys) await page.keyboard.down(key)
      await page.clock.runFor(50)
      for (const key of keys) await page.keyboard.up(key)
    }
    assert.fail('Did not reach ' + JSON.stringify(p))
  }
  const closeEnough = (p) =>
    page.evaluate(
      ({ x, y }) =>
        Math.hypot(x - window.emberWalker.x, y - window.emberWalker.y) < 12,
      p,
    )
  const press = async () => {
    await page.keyboard.press('f')
    await page.clock.runFor(118)
  }
  const hasPrompt = (p) => async () =>
    (await interact.isVisible()) &&
    (await interact.textContent()).includes(p.name)
  const span = VAULT_FLOOR[0]
  const center = pathY(CAMPAIGN[7].path, span.x)
  const spine = spanGeometry(span, center, false)
  const west = { x: span.x - 26, y: spine.y }
  await walk(west, () => closeEnough(west))
  await page.keyboard.down('d')
  await page.clock.runFor(600)
  await page.keyboard.up('d')
  assert.match(await page.locator('body').innerText(), /Guard across the narrow spine/)
  assert.match(await mission.textContent(), /first gold chute/)
  if (process.env.ASHEN_VAULT_SCREENSHOT)
    await page.screenshot({ path: process.env.ASHEN_VAULT_SCREENSHOT, timeout: 7500 })
  await page.keyboard.down('k')
  await page.keyboard.down('d')
  await page.clock.runFor(600)
  await page.keyboard.up('d')
  await page.keyboard.up('k')
  assert.match(await mission.textContent(), /second gold chute/)
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')).campaign)
  assert.equal((await save()).vault, 2)
  await page.clock.resume()
  await page.reload()
  await waitMission('second gold chute')
  await page.waitForFunction(() => !!window.emberWalker)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  const next = VAULT_FLOOR[1], nextCenter = pathY(CAMPAIGN[7].path, next.x)
  const trestle = spanGeometry(next, nextCenter, true)
  await walk(trestle.lever, hasPrompt({ name: 'Swing the wide trestle' }))
  await press()
  assert.equal((await save()).vault, 3)
  const westWide = { x: next.x - 24, y: trestle.y }
  await walk(westWide, () => closeEnough(westWide))
  await page.keyboard.down('d')
  await page.clock.runFor(560)
  await page.keyboard.up('d')
  assert.match(await mission.textContent(), /Brace the floor/)
  assert.equal((await save()).beat, 8)
  assert.deepEqual(errors, [])
  console.log('Counting House: blocked unguarded, guarded the spine, reloaded, swung and crossed the wide trestle.')
} finally {
  await browser.close()
}
