import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { CHOIR_LATCH, CHOIR_MIRRORS } from '../src/choirRelay.js'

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
    if (window.name !== 'ash-relay-seeded') {
      window.name = 'ash-relay-seeded'
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({ campaign: { chapter: 6, layout: 2, beat: 4 } }),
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
        window.choirWalker = { x, y }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  })
  const interact = page.locator('#interact')
  const mission = page.locator('#mission span')
  const waitMission = (text) =>
    page.waitForFunction(
      (s) => document.querySelector('#mission span')?.textContent.includes(s),
      text,
    )
  const save = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')).campaign)
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await waitMission(CHOIR_MIRRORS[0].name)
  await page.waitForFunction(() => !!window.choirWalker)
  await page.clock.install()
  const freeze = async () =>
    page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await freeze()
  const navigate = async (target) => {
    for (let i = 0; i < 90; i++) {
      if (
        (await interact.isVisible()) &&
        (await interact.textContent()).includes(target.name)
      )
        return
      const actual = await page.evaluate(() => window.choirWalker)
      const dx = target.x - actual.x,
        dy = target.y - actual.y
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
    assert.fail('No interaction for ' + target.name)
  }
  const press = async () => {
    await page.keyboard.press('f')
    await page.clock.runFor(117)
  }
  await navigate(CHOIR_MIRRORS[0])
  await press()
  assert.equal((await save()).relay, 1)
  assert.match(await mission.textContent(), /west mirror/)
  await press()
  assert.equal((await save()).relay, 2)
  assert.match(await mission.textContent(), /east mirror/)
  await page.clock.resume()
  await page.reload()
  await waitMission(CHOIR_MIRRORS[1].name)
  await page.waitForFunction(() => !!window.choirWalker)
  assert.equal((await save()).relay, 2)
  await freeze()
  await navigate(CHOIR_MIRRORS[1])
  await press()
  assert.match(await mission.textContent(), /revealed latch/)
  if (process.env.ASHEN_RELAY_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_RELAY_SCREENSHOT,
      timeout: 7500,
    })
  await navigate(CHOIR_LATCH)
  await press()
  assert.match(await mission.textContent(), /loose brass plate/)
  assert.equal((await save()).beat, 5)
  assert.deepEqual(errors, [])
  console.log(
    'Choir mirrors: physical keyboard approach, wrong dial, mid-puzzle reload and opened latch passed.',
  )
} finally {
  await browser.close()
}
