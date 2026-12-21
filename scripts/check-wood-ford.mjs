import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const bridgeRoute = process.env.ASHEN_FORD_ROUTE === 'bridge'
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((bridgeRoute) => {
    if (window.name !== 'ford-seeded') {
      window.name = 'ford-seeded'
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({
          woods: true,
          woodsStage: 'oath-crossing',
          x: 590,
          y: bridgeRoute ? -74 : 146,
        }),
      )
    }
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, ...args) {
      if (this.canvas.isConnected && ((rx === 23 && ry === 8) || (rx === 43 && ry === 47))) {
        const now = performance.now(),
          f = (window.fordFrame ??= { shadows: [] })
        if (f.now !== now) {
          f.now = now
          f.shadows = []
        }
        if (rx === 23) f.shadows.push({ x, y })
        else {
          f.player = { x, y: y + 31 }
          const { e, f: top } = this.getTransform()
          f.camera = { e, top, w: this.canvas.width, h: this.canvas.height }
        }
      }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  }, bridgeRoute)
  const frame = () => page.evaluate(() => window.fordFrame)
  const stage = () => page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')).woodsStage)
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const move = async (goal, extra = []) => {
    const { player: p } = await frame()
    const dx = goal.x - p.x,
      dy = goal.y - p.y
    const x = Math.abs(dx) > 4 && Math.abs(dx) >= Math.abs(dy) * 0.48
    const y = Math.abs(dy) > 4 && Math.abs(dy) >= Math.abs(dx) * 0.48
    const keys = [...(x ? [dx > 0 ? 'd' : 'a'] : []), ...(y ? [dy > 0 ? 's' : 'w'] : []), ...extra]
    for (const k of keys) await page.keyboard.down(k)
    await page.clock.runFor(70)
    for (const k of keys) await page.keyboard.up(k)
  }
  const walk = async (goal) => {
    for (let i = 0; i < 180; i++) {
      if (dist((await frame()).player, goal) < 10) return
      await move(goal)
    }
    assert.fail(
      'Unreachable ' + JSON.stringify(goal) + ' at ' + JSON.stringify((await frame()).player),
    )
  }
  const fight = async (next) => {
    for (let i = 0; i < 420; i++) {
      if ((await stage()) === next) return
      const f = await frame(),
        p = f.player
      const enemy = f.shadows
        .filter((v) => dist(v, p) > 10)
        .sort((a, b) => dist(a, p) - dist(b, p))[0]
      if (enemy && f.camera) {
        const { e, top, w, h } = f.camera
        await page.keyboard.down('j')
        await page.mouse.move(
          Math.max(1, Math.min(1279, ((enemy.x + e) * 1280) / w)),
          Math.max(1, Math.min(799, ((enemy.y + top - 25) * 800) / h)),
        )
        await move(dist(enemy, p) > 28 ? enemy : p, [
          ...(i % 5 === 0 ? ['q'] : []),
          ...(i % 7 === 0 ? ['e'] : []),
          ...(i % 11 === 0 ? ['r'] : []),
        ])
        await page.keyboard.up('j')
      } else await page.clock.runFor(70)
    }
    assert.fail('Combat did not reach ' + next + ' from ' + (await stage()))
  }
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForSelector('#hud')
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('k')
  await page.clock.runFor(70)
  if (process.env.ASHEN_FORD_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_FORD_SCREENSHOT,
      timeout: 10000,
    })
  if (bridgeRoute) {
    await walk({ x: 650, y: -74 })
    await walk({ x: 820, y: -74 })
  } else {
    await walk({ x: 650, y: 146 })
    await walk({ x: 720, y: 163 })
    await walk({ x: 820, y: 146 })
  }
  assert.ok((await frame()).player.x > 805)
  await fight('oath-yard')
  await page.keyboard.up('k')
  await page.clock.resume()
  await page.reload()
  await page.waitForFunction(
    () =>
      document.querySelector('#mission span').textContent.includes('court sentries') ||
      document.querySelector('#mission span').textContent.includes('shield') ||
      document.querySelector('#mission span').textContent.includes('guards'),
  )
  assert.equal(await stage(), 'oath-yard')
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('k')
  await page.clock.runFor(100)
  await fight('awakened')
  await walk({ x: 865, y: 0 })
  await page.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Face Varric'),
  )
  await page.keyboard.up('k')
  assert.deepEqual(errors, [])
  console.log(
    'Whispering Woods: walked the ' +
      (bridgeRoute ? 'plank span' : 'stone ford') +
      ', defeated lookout, restored yard checkpoint, broke shield and reached the original duel.',
  )
} finally {
  await browser.close()
}
