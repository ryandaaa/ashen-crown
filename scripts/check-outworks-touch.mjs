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
  await page.addInitScript(() =>
    localStorage.setItem(
      'ashen-v1',
      JSON.stringify({ road: 'eastwatch-breach', x: 704, y: -414 }),
    ),
  )
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForFunction(() =>
    document
      .querySelector('#mission span')
      ?.textContent.includes('Flash Step through'),
  )
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  const cdp = await page.context().newCDPSession(page)
  const stick = await page.locator('#joystick').boundingBox()
  const dash = await page
    .getByRole('button', { name: 'Flash Step' })
    .boundingBox()
  assert.ok(stick && dash)
  const right = {
    id: 1,
    x: stick.x + stick.width * 0.9,
    y: stick.y + stick.height / 2,
  }
  const skill = {
    id: 2,
    x: dash.x + dash.width / 2,
    y: dash.y + dash.height / 2,
  }
  const touch = (type, touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const road = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')).road)
  await touch('touchStart', [right])
  await page.clock.runFor(800)
  await touch('touchEnd', [])
  assert.equal(await road(), 'eastwatch-breach')
  await touch('touchStart', [right, skill])
  await page.clock.runFor(350)
  await touch('touchEnd', [])
  assert.ok(['eastwatch-open', 'eastwatch-watch'].includes(await road()))
  assert.deepEqual(errors, [])
  console.log(
    'Outworks: emulated touch joystick cannot walk through stockade; simultaneous Flash Step opens it.',
  )
} finally {
  await browser.close()
}
