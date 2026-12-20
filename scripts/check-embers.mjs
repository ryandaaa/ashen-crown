import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { LEE_BRAZIER, LOWER_BEACON } from '../src/beaconEmber.js'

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
        JSON.stringify({ campaign: { chapter: 5, layout: 2, beat: 3 } }),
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
  await waitMission(LOWER_BEACON.name)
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
  const open = { x: -145, y: -41 }
  await walk(open, () => closeEnough(open))
  await page.clock.runFor(1300)
  assert.equal(await mission.textContent(), LEE_BRAZIER.name)
  await walk(LEE_BRAZIER, hasPrompt(LEE_BRAZIER))
  await press()
  assert.equal(await mission.textContent(), LOWER_BEACON.name)
  if (process.env.ASHEN_EMBER_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_EMBER_SCREENSHOT,
      timeout: 7500,
    })
  await page.keyboard.down('k')
  await walk(LOWER_BEACON, hasPrompt(LOWER_BEACON))
  await press()
  await page.keyboard.up('k')
  assert.match(await mission.textContent(), /Find the stone stairs/)
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('ashen-v1')).campaign.beat,
    ),
    4,
  )
  await page.clock.resume()
  await page.reload()
  await waitMission('Find the stone stairs')
  assert.deepEqual(errors, [])
  console.log(
    'Beacon Line: coals extinguished, relit at lee brazier, guarded delivery and reload passed.',
  )
} finally {
  await browser.close()
}
