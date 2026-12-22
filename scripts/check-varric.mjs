import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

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
  page.setDefaultTimeout(Number(process.env.ASHEN_BROWSER_TIMEOUT) || 9000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fill
    CanvasRenderingContext2D.prototype.fill = function (...args) {
      if (
        this.fillStyle === '#a62c3fbb' ||
        String(this.fillStyle).startsWith('rgba(166, 44, 63,')
      )
        window.cutWasPainted = true
      return Reflect.apply(fill, this, args)
    }
    localStorage.setItem(
      'ashen-v1',
      JSON.stringify({ woods: true, woodsStage: 'awakened', x: 910, y: 0 }),
    )
  })
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Face Varric'),
  )
  await page.keyboard.press('f')
  for (let i = 0; i < 8; i++) await page.locator('#next').click()
  await page.locator('#boss').waitFor({ state: 'visible' })
  assert.equal(await page.locator('#boss').getAttribute('aria-valuenow'), '32')

  await page.keyboard.press('r')
  await page.keyboard.press('e')
  await page.keyboard.press('q')
  // Fight from inside sword range using real inputs, without changing the running game's state.
  for (let i = 0; i < 7; i++) {
    const hp = Number(await page.locator('#boss').getAttribute('aria-valuenow'))
    if (hp <= 16) break
    await page.mouse.click(670, 400)
    await page.waitForTimeout(240)
  }
  await page.waitForFunction(() =>
    document
      .querySelector('#notice')
      .textContent.includes('Varric changes stance.'),
  )
  const phaseHp = Number(
    await page.locator('#boss').getAttribute('aria-valuenow'),
  )
  assert.ok(phaseHp > 0 && phaseHp <= 16, phaseHp)
  await page.waitForFunction(() =>
    document
      .querySelector('#mission span')
      .textContent.includes('Step aside or parry the cut'),
  )
  await page.waitForFunction(() => window.cutWasPainted === true)
  if (process.env.ASHEN_DUEL_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_DUEL_SCREENSHOT,
      timeout: 3000,
    })
  // Move out of the marked line and let the strike render to completion.
  await page.keyboard.down('w')
  await page.waitForTimeout(1500)
  await page.keyboard.up('w')
  assert.deepEqual(errors, [])
  console.log(
    'Varric: legacy checkpoint, challenge, actual damage, second stance and reduced-motion rendering passed',
  )
} finally {
  await browser.close()
}
