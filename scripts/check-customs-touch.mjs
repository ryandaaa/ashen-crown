import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    localStorage.setItem(
      'ashen-v1',
      JSON.stringify({
        area: 'ironhold',
        ironholdStage: 'causeway',
        woodsStage: 'complete',
        chainsCut: [],
        x: -780,
        y: 285,
        ironholdTasks: {
          tollWinches: ['toll-north', 'toll-south'],
          customsPhase: 3,
          customsCartX: -1040,
          customsBridge: false,
        },
      }),
    )
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (this.canvas.isConnected && rx === 43 && ry === 47)
        window.touchGuard = { x, y: y + 31 }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  })
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForFunction(() =>
    document
      .querySelector('#interact')
      ?.textContent.includes('Release the dock bridge'),
  )
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await page.locator('#interact').tap()
  await page.clock.runFor(200)
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ashen-v1')),
  )
  assert.equal(saved.ironholdTasks.customsBridge, true)
  const stick = await page.locator('#joystick').boundingBox()
  const guard = await page
    .getByRole('button', { name: 'Guard / parry' })
    .boundingBox()
  assert.ok(stick && guard)
  const g = {
    id: 1,
    x: guard.x + guard.width / 2,
    y: guard.y + guard.height / 2,
  }
  const center = {
    id: 2,
    x: stick.x + stick.width / 2,
    y: stick.y + stick.height / 2,
  }
  await touch('touchStart', [
    g,
    { ...center, y: center.y + stick.height * 0.3 },
  ])
  await page.clock.runFor(180)
  let before = await page.evaluate(() => window.touchGuard)
  assert.ok(before.y > 290 && before.y < 330, JSON.stringify(before))
  await touch('touchMove', [g, { ...center, x: center.x + stick.width * 0.4 }])
  await page.clock.runFor(2800)
  const after = await page.evaluate(() => window.touchGuard)
  await touch('touchEnd', [])
  assert.ok(after.x > -575, JSON.stringify({ before, after }))
  assert.ok(after.y >= 264 && after.y <= 346, JSON.stringify(after))
  assert.deepEqual(errors, [])
  console.log(
    'Customs: emulated touch lever, simultaneous Guard and joystick, actual bridge traversal passed.',
  )
} finally {
  await browser.close()
}
