import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { pathY } from '../src/campaign.js'
import {
  NORTH_STOPS,
  northPoint,
  NORTH_CUTS,
  NORTH_BARRIER,
} from '../src/northPass.js'
import { NORTH_CAMPAIGN } from '../src/campaignSecondAct.js'

const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
const errors = []
const yAt = (x) => pathY(NORTH_CAMPAIGN.path, x)
const point = (i) => northPoint(i, yAt)
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)
async function open(save, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1280, height: 800 },
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((save) => {
    localStorage.setItem('ashen-v1', JSON.stringify(save))
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (
        this.canvas.isConnected &&
        ((rx === 22 && ry === 8) || (rx === 43 && ry === 47))
      ) {
        const now = performance.now(),
          f = (window.northFrame ??= { shadows: [] })
        if (f.now !== now) {
          f.now = now
          f.shadows = []
        }
        if (rx === 22) f.shadows.push({ x, y })
        else {
          f.player = { x, y: y + 31 }
          const { e, f: top } = this.getTransform()
          f.camera = { e, top, w: this.canvas.width, h: this.canvas.height }
        }
      }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  }, save)
  await page.goto(url)
  await page.waitForSelector('#hud')
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  return page
}
const saved = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
const stage = async (p) => (await saved(p)).campaign.north ?? 0
const frame = (p) => p.evaluate(() => window.northFrame)
async function move(page, goal, extras = []) {
  const p = (await frame(page)).player,
    dx = goal.x - p.x,
    dy = goal.y - p.y
  const keys = [
    ...(Math.abs(dx) > 3 && Math.abs(dx) >= Math.abs(dy) * 0.48
      ? [dx > 0 ? 'd' : 'a']
      : []),
    ...(Math.abs(dy) > 3 && Math.abs(dy) >= Math.abs(dx) * 0.48
      ? [dy > 0 ? 's' : 'w']
      : []),
    ...extras,
  ]
  for (const k of keys) await page.keyboard.down(k)
  await page.clock.runFor(70)
  for (const k of keys) await page.keyboard.up(k)
}
async function aim(page, foe) {
  const {
    camera: { e, top, w, h },
  } = await frame(page)
  await page.mouse.move(
    Math.max(1, Math.min(1279, ((foe.x + e) * 1280) / w)),
    Math.max(1, Math.min(799, ((foe.y + top - 28) * 800) / h)),
  )
}
async function screenshot(page, name) {
  if (process.env.ASHEN_NORTH_SHOTS)
    await page.screenshot({
      path: process.env.ASHEN_NORTH_SHOTS + '-' + name + '.png',
      timeout: 90000,
    })
}
try {
  let page = await open({ campaign: { chapter: 9, beat: 1, layout: 2 } })
  await page.keyboard.down('k')
  await page.clock.runFor(100)
  // Test actual barrier collision with the player on the old centre line.
  const cut = NORTH_CUTS[0]
  for (let i = 0; i < 100; i++) {
    await move(page, { x: cut.x + 70, y: yAt(cut.x) })
    if ((await frame(page)).player.x > cut.x - cut.half - 20) break
  }
  const before = (await frame(page)).player
  await page.keyboard.down('d')
  await page.clock.runFor(350)
  await page.keyboard.up('d')
  assert.ok(
    (await frame(page)).player.x < cut.x - cut.half,
    JSON.stringify(before),
  )
  await screenshot(page, 'windbreak')
  // Return away from the lip before lining up the upper opening.
  for (
    let i = 0;
    i < 30 && dist((await frame(page)).player, point(0)) > 12;
    i++
  )
    await move(page, point(0))
  for (let n = 0; n < NORTH_STOPS.length; n++) {
    if ((await stage(page)) > n) continue
    const target = point(n)
    for (let i = 0; i < 720; i++) {
      if ((await stage(page)) > n || (await saved(page)).campaign.beat === 2)
        break
      const f = await frame(page),
        p = f.player
      const foe = target.squad
        ? f.shadows
            .filter((q) => dist(p, q) > 13)
            .sort((a, b) => dist(p, a) - dist(p, b))[0]
        : null
      if (foe) {
        await page.keyboard.down('j')
        await aim(page, foe)
        await move(page, dist(p, foe) > 30 ? foe : p, [
          ...(i % 5 === 0 ? ['q'] : []),
          ...(i % 7 === 0 ? ['e'] : []),
          ...(i % 11 === 0 ? ['r'] : []),
        ])
        await page.keyboard.up('j')
      } else {
        await move(page, target)
        if (target.latch && (await page.locator('#interact').isVisible())) {
          await screenshot(page, 'gate')
          await page.keyboard.press('f')
          await page.clock.runFor(100)
        }
      }
    }
    if (n === NORTH_STOPS.length - 1)
      assert.equal((await saved(page)).campaign.beat, 2)
    else
      assert.equal(
        await stage(page),
        n + 1,
        JSON.stringify({ n, frame: await frame(page) }),
      )
    if (n === 3) await screenshot(page, 'washout')
    if (n === 2) {
      const exact = await saved(page)
      await page.close()
      page = await open(exact)
      await page.keyboard.down('k')
      await page.clock.runFor(100)
      assert.equal(await stage(page), 3)
      assert.match(
        await page.locator('#mission span').textContent(),
        /plank bridge/,
      )
    }
  }
  await page.keyboard.up('k')
  await page.close()

  // Mobile emulation: the actual touch joystick and Guard move across the
  // lower plank bridge. The game-generated checkpoint proves both edges crossed.
  page = await open(
    { campaign: { chapter: 9, beat: 1, layout: 2, north: 3 } },
    true,
  )
  const cdp = await page.context().newCDPSession(page)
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
  const touch = (type, touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [g, center])
  await page.clock.runFor(100)
  for (let i = 0; i < 250 && (await stage(page)) < 5; i++) {
    const n = await stage(page),
      target = point(n),
      p = (await frame(page)).player
    const dx = target.x - p.x,
      dy = target.y - p.y
    const len = Math.max(1, Math.hypot(dx, dy))
    await touch('touchMove', [
      g,
      {
        ...center,
        x: center.x + (dx / len) * stick.width * 0.38,
        y: center.y + (dy / len) * stick.height * 0.38,
      },
    ])
    await page.clock.runFor(60)
  }
  await touch('touchEnd', [])
  assert.equal(await stage(page), 5, JSON.stringify(await frame(page)))
  assert.ok((await frame(page)).player.x > NORTH_CUTS[1].x + NORTH_CUTS[1].half)
  await screenshot(page, 'touch')
  assert.deepEqual(errors, [])
  await page.close()
  console.log(
    'North pass: wall collision, both real crossings, two cleared squads, checkpoint restore, opened gate and touch crossing.',
  )
} finally {
  await browser.close()
}
