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
        woods: true,
        woodsStage: 'trail-ridge',
        x: -310,
        y: -140,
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
        window.pilgrimTouch = { x, y: y + 31 }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  })
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForFunction(() =>
    document
      .querySelector('#mission span')
      ?.textContent.includes('split ridge'),
  )
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  const cdp = await page.context().newCDPSession(page)
  const stick = await page.locator('#joystick').boundingBox(),
    guard = await page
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
  const touch = (type, touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pos = () => page.evaluate(() => window.pilgrimTouch)
  await touch('touchStart', [g, { ...center, x: center.x + stick.width * 0.4 }])
  await page.clock.runFor(600)
  const west = await pos()
  assert.ok(west.x < -265, JSON.stringify(west))
  // The irregular lip bends west; step away from it before climbing the shoulder.
  await touch('touchMove', [g, { ...center, x: center.x - stick.width * 0.4 }])
  await page.clock.runFor(400)
  await touch('touchMove', [g, { ...center, y: center.y - stick.height * 0.4 }])
  await page.clock.runFor(1050)
  const north = await pos()
  assert.ok(north.y < -205, JSON.stringify(north))
  await touch('touchMove', [g, { ...center, x: center.x + stick.width * 0.4 }])
  await page.clock.runFor(1900)
  const east = await pos()
  await touch('touchEnd', [])
  assert.ok(east.x > -210, JSON.stringify({ west, north, east }))
  assert.deepEqual(errors, [])
  console.log(
    'Pilgrim trail: physical touch joystick + Guard cannot cross the fissure directly, can traverse its northern shoulder.',
  )
} finally {
  await browser.close()
}
