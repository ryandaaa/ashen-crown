import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })

async function verifyWard(touch) {
  const page = await browser.newPage({
    viewport: touch
      ? { width: 390, height: 844 }
      : { width: 1280, height: 800 },
    isMobile: touch,
    hasTouch: touch,
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(Number(process.env.ASHEN_BROWSER_TIMEOUT) || 9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    // Record the existing canvas paint and not game state. Both tests drive real inputs.
    const fill = CanvasRenderingContext2D.prototype.fill
    const stroke = CanvasRenderingContext2D.prototype.stroke
    CanvasRenderingContext2D.prototype.fill = function (...args) {
      if (String(this.fillStyle).startsWith('rgba(189, 40, 25,'))
        window.wardLinePainted = true
      return Reflect.apply(fill, this, args)
    }
    CanvasRenderingContext2D.prototype.stroke = function (...args) {
      if (this.strokeStyle === '#b9f8ff') window.returnPainted = true
      return Reflect.apply(stroke, this, args)
    }
    if (window.name !== 'ward-seeded') {
      window.name = 'ward-seeded'
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({ road: 'bell', x: 155, y: 116 }),
      )
    }
  })
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForFunction(() =>
    document
      .querySelector('#interact')
      .textContent.includes('Ring the storm bell'),
  )
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  const cdp = touch ? await page.context().newCDPSession(page) : null
  const touchAt = (box) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    })
  const release = () =>
    cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  if (touch) {
    const interact = await page.locator('#interact').boundingBox()
    assert.ok(interact, 'the touch interaction button is visible')
    await touchAt(interact)
    await release()
  } else await page.keyboard.press('f')
  for (
    let i = 0;
    i < 75 && !(await page.evaluate(() => window.wardLinePainted));
    i++
  )
    await page.clock.runFor(16)
  assert.equal(await page.evaluate(() => window.wardLinePainted), true)
  assert.match(
    await page.locator('#mission span').textContent(),
    /Hold the circle/,
  )
  if (!touch && process.env.ASHEN_WARD_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_WARD_SCREENSHOT,
      timeout: 3000,
    })
  await page.clock.runFor(930)
  if (touch) {
    const guard = await page
      .getByRole('button', { name: 'Guard / parry' })
      .boundingBox()
    assert.ok(guard, 'the touch Guard button is visible')
    await touchAt(guard)
    await page.clock.runFor(320)
    await release()
  } else {
    await page.mouse.move(640, 430)
    await page.mouse.down({ button: 'right' })
    await page.clock.runFor(320)
    await page.mouse.up({ button: 'right' })
  }
  assert.equal(
    await page.evaluate(() => window.returnPainted),
    true,
    'Guard reflects the bolt on screen',
  )
  assert.deepEqual(errors, [])
  await page.close()
}

try {
  await verifyWard(false)
  await verifyWard(true)
  console.log(
    'Storm bell: legacy save, locked archer shot and timed mouse and touch Guard passed.',
  )
} finally {
  await browser.close()
}
