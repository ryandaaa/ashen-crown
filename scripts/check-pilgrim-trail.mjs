import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { nextWaypoint } from '../src/guidance.js'
import { woodland, woodBlocked } from '../src/woods.js'
import {
  TRAIL_POST,
  RIDGE_ENTRY,
  RIDGE_POST,
  DESCENT_ENTRY,
  TRAIL_HORN,
} from '../src/pilgrimTrail.js'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
// The same seeded props that the browser uses; no reads or mutations of the live game engine.
globalThis.document = {
  createElement: () => ({
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  }),
}
woodland()
delete globalThis.document
const browser = await chromium.launch({ executablePath })
const errors = []
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
async function open(data) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((save) => {
    localStorage.setItem('ashen-v1', JSON.stringify(save))
    const ellipse = CanvasRenderingContext2D.prototype.ellipse,
      fillRect = CanvasRenderingContext2D.prototype.fillRect,
      fill = CanvasRenderingContext2D.prototype.fill
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (
        this.canvas.isConnected &&
        ((rx === 23 && ry === 8) || (rx === 43 && ry === 47))
      ) {
        const now = performance.now(),
          f = (window.pilgrimFrame ??= { shadows: [] })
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
    CanvasRenderingContext2D.prototype.fillRect = function (
      x,
      y,
      w,
      h,
      ...args
    ) {
      if (
        this.canvas.isConnected &&
        this.fillStyle === '#d3af72' &&
        w === 8 &&
        h === 3
      ) {
        window.pilgrimRunner = { x: x - 11, y: y + 94 }
      }
      return fillRect.call(this, x, y, w, h, ...args)
    }
    CanvasRenderingContext2D.prototype.fill = function (...args) {
      if (this.canvas.isConnected && this.fillStyle === '#9d4e48')
        window.hornPainted = true
      return fill.apply(this, args)
    }
  }, data)
  await page.goto(url)
  await page.waitForSelector('#hud')
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('k')
  await page.clock.runFor(100)
  return page
}
const saved = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
const stage = async (p) => (await saved(p)).woodsStage
const frame = (p) => p.evaluate(() => window.pilgrimFrame)
const mission = (p) => p.locator('#mission span').textContent()
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.55)
const wp = (p, goal) =>
  nextWaypoint(p, goal, (x, y) =>
    [
      [0, 0],
      [12, 0],
      [-12, 0],
      [0, 12],
      [0, -12],
    ].some(([dx, dy]) => woodBlocked(x + dx, y + dy)),
  )
async function move(page, goal, extra = []) {
  const p = (await frame(page)).player,
    dx = goal.x - p.x,
    dy = goal.y - p.y
  const keys = [
    ...(Math.abs(dx) > 2 && Math.abs(dx) >= Math.abs(dy) * 0.48
      ? [dx > 0 ? 'd' : 'a']
      : []),
    ...(Math.abs(dy) > 2 && Math.abs(dy) >= Math.abs(dx) * 0.48
      ? [dy > 0 ? 's' : 'w']
      : []),
    ...extra,
  ]
  for (const k of keys) await page.keyboard.down(k)
  await page.clock.runFor(70)
  for (const k of keys) await page.keyboard.up(k)
}
async function walk(page, goal, stop = 16) {
  for (let i = 0; i < 320; i++) {
    const p = (await frame(page)).player
    if (dist(p, goal) < stop) return
    await move(page, wp(p, goal))
  }
  assert.fail(
    'Cannot reach ' +
      JSON.stringify(goal) +
      ' from ' +
      JSON.stringify((await frame(page)).player),
  )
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
async function begin(page) {
  for (let i = 0; i < 100; i++) {
    if (/Stop the runner/.test(await mission(page))) return
    await move(page, { x: -470, y: -20 })
  }
  assert.fail('Runner did not appear')
}
async function fight(page, next, post) {
  for (let i = 0; i < 850; i++) {
    if ((await stage(page)) === next) return
    const f = await frame(page),
      p = f.player
    const enemy = f.shadows
      .filter((s) => dist(s, p) > 12)
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
    if (!enemy) {
      await move(page, wp(p, post))
      continue
    }
    await page.keyboard.down('j')
    await aim(page, enemy)
    await move(page, dist(enemy, p) > 30 ? wp(p, enemy) : p, [
      ...(i % 5 === 0 ? ['q'] : []),
      ...(i % 7 === 0 ? ['e'] : []),
      ...(i % 11 === 0 ? ['r'] : []),
    ])
    await page.keyboard.up('j')
  }
  assert.fail(
    'Failed to clear ' +
      (await mission(page)) +
      ' from ' +
      JSON.stringify((await frame(page)).player),
  )
}
async function reopen(page) {
  const data = await saved(page)
  await page.close()
  return open(data)
}
async function screenshot(page, name) {
  if (process.env.ASHEN_PILGRIM_SHOTS)
    await page.screenshot({
      path: process.env.ASHEN_PILGRIM_SHOTS + '-' + name + '.png',
      timeout: 90000,
    })
}
const initial = { woods: true, woodsStage: 'trail', x: -560, y: 0 }
try {
  // Interception is a real aimed lightning strike, not a set stage or deleted enemy.
  let page = await open(initial)
  await begin(page)
  const runner = await page.evaluate(() => window.pilgrimRunner)
  assert.ok(runner)
  await screenshot(page, 'runner')
  await page.keyboard.down('q')
  await aim(page, runner)
  await page.clock.runFor(140)
  await page.keyboard.up('q')
  assert.doesNotMatch(await mission(page), /Stop the runner/)
  assert.equal(await page.evaluate(() => !!window.hornPainted), false)
  await fight(page, 'trail-ridge', TRAIL_POST)
  assert.equal(await page.evaluate(() => !!window.hornPainted), false)
  await page.close()

  // Ignoring the runner is also valid: his actual arrival at the horn calls
  // the bounded pair of reserves, then the same route remains playable.
  page = await open(initial)
  await begin(page)
  for (
    let i = 0;
    i < 65 && !(await page.evaluate(() => !!window.hornPainted));
    i++
  )
    await page.clock.runFor(80)
  assert.ok(
    await page.evaluate(() => window.hornPainted),
    'runner reached and raised the horn flag',
  )
  await walk(page, { x: TRAIL_HORN.x - 20, y: TRAIL_HORN.y + 24 }, 28)
  await screenshot(page, 'horn')
  await fight(page, 'trail-ridge', TRAIL_POST)
  page = await reopen(page)
  assert.equal(await stage(page), 'trail-ridge')
  await walk(page, RIDGE_ENTRY, 18)
  await screenshot(page, 'ridge')
  await walk(page, RIDGE_POST, 18)
  await fight(page, 'trail-descent', RIDGE_POST)
  page = await reopen(page)
  assert.equal(await stage(page), 'trail-descent')
  await walk(page, DESCENT_ENTRY, 26)
  await walk(page, { x: 70, y: -7 }, 20)
  assert.equal(await stage(page), 'shrine')
  assert.match(await page.locator('#interact').textContent(), /Read the oath/)
  assert.deepEqual(errors, [])
  console.log(
    'Pilgrim trail: actual lightning interception, escaped runner and horn, both fights and saved ridge/descent to original oath passed.',
  )
} finally {
  await browser.close()
}
