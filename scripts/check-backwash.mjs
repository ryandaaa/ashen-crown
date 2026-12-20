import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  for (const brace of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(9000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(() => {
      const fill = CanvasRenderingContext2D.prototype.fill
      CanvasRenderingContext2D.prototype.fill = function (...args) {
        if (String(this.fillStyle).startsWith('rgba(126, 208, 220,'))
          window.washPainted = true
        return Reflect.apply(fill, this, args)
      }
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({
          x: 1800,
          y: 60,
          area: 'ironhold',
          ironholdStage: 'run',
          chainsCut: ['warehouse', 'crane', 'east'],
          woodsStage: 'complete',
          cleared: true,
          finished: true,
        }),
      )
    })
    await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
    await page.waitForFunction(
      () => document.querySelector('#speaker').textContent === 'Loyalist',
    )
    await page.locator('#next').click()
    await page.waitForFunction(() =>
      document.querySelector('#mission span').textContent.includes('backwash'),
    )
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 80))
    if (brace) {
      await page.mouse.move(640, 440)
      await page.mouse.down({ button: 'right' })
    }
    for (
      let i = 0;
      i < 100 && !(await page.evaluate(() => window.washPainted));
      i++
    )
      await page.clock.runFor(16)
    assert.equal(
      await page.evaluate(() => window.washPainted),
      true,
      'wave crest paints in reduced motion',
    )
    await page.clock.runFor(290)
    if (!brace && process.env.ASHEN_WASH_SCREENSHOT)
      await page.screenshot({
        path: process.env.ASHEN_WASH_SCREENSHOT,
        timeout: 3000,
      })
    await page.clock.runFor(225)
    if (brace) await page.mouse.up({ button: 'right' })
    const mana = parseInt(await page.locator('#mana span').textContent(), 10)
    if (brace) assert.equal(mana, 100, 'Guard braces against the surge')
    else
      assert.ok(
        mana < 97,
        `the crossing surge costs mana while unbraced; got ${mana}`,
      )
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log(
    'Ironhold: legacy checkpoint, visible westbound backwash and real-input Guard passed.',
  )
} finally {
  await browser.close()
}
