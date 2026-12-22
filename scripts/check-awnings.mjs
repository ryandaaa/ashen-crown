import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { CAMPAIGN } from '../src/campaignData.js'
import { pathY } from '../src/campaign.js'
import { awningTarget, MARKET_AWNINGS } from '../src/marketAwnings.js'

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
    if (window.name !== 'ash-market-seeded') {
      window.name = 'ash-market-seeded'
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({ campaign: { chapter: 11, layout: 2, beat: 9 } }),
      )
    }
    // Observe only Kael's shadow; drive the movement using the real keyboard controls.
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...rest
    ) {
      if (this.canvas.isConnected && rx === 22 && ry === 8)
        window.marketWalker = { x, y }
      return ellipse.call(this, x, y, rx, ry, ...rest)
    }
  })
  const mission = page.locator('#mission span')
  const waitMission = (str) =>
    page.waitForFunction(
      (s) => document.querySelector('#mission span')?.textContent.includes(s),
      str,
    )
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await waitMission(MARKET_AWNINGS[0].name)
  await page.waitForFunction(() => !!window.marketWalker)
  assert.equal(
    await page.getByRole('button', { name: 'Chain Lightning' }).isDisabled(),
    true,
  )
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('w')
  await page.clock.runFor(160)
  await page.keyboard.up('w')
  await page.keyboard.down('d')
  await page.clock.runFor(450)
  await page.keyboard.up('d')
  assert.match(await page.locator('body').innerText(), /Stay out of the light/)
  assert.equal(await mission.textContent(), MARKET_AWNINGS[0].name)
  if (process.env.ASHEN_MARKET_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_MARKET_SCREENSHOT,
      timeout: 120000,
    })
  for (const row of MARKET_AWNINGS) {
    const target = awningTarget({ ...row, y: pathY(CAMPAIGN[11].path, row.x) })
    for (let i = 0; i < 85 && (await mission.textContent()) === row.name; i++) {
      const actor = await page.evaluate(() => window.marketWalker)
      const dx = target.x - actor.x,
        dy = target.y - actor.y
      const x = Math.abs(dx) > 5 && Math.abs(dx) >= Math.abs(dy) * 0.49
      const y = Math.abs(dy) > 5 && Math.abs(dy) >= Math.abs(dx) * 0.49
      const keys = [
        ...(x ? [dx > 0 ? 'd' : 'a'] : []),
        ...(y ? [dy > 0 ? 's' : 'w'] : []),
      ]
      for (const key of keys) await page.keyboard.down(key)
      await page.clock.runFor(50)
      for (const key of keys) await page.keyboard.up(key)
    }
    assert.notEqual(await mission.textContent(), row.name)
  }
  await page.clock.runFor(52)
  assert.match(await mission.textContent(), /Take the original order/)
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('ashen-v1')).campaign.beat,
    ),
    10,
  )
  await page.clock.resume()
  await page.reload()
  await waitMission('Take the original order')
  assert.deepEqual(errors, [])
  console.log(
    'Northern Banners: lit approach rejected, three shadows crossed, seal checkpoint reloaded.',
  )
} finally {
  await browser.close()
}
