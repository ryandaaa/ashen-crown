import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { nextWaypoint } from '../src/guidance.js'
import { ironholdBlocked } from '../src/ironhold.js'
import {
  SALT_ENTRY,
  CART_START,
  CART_STOP,
  SALT_GATE,
  SALT_EXIT,
  PUMP_ENTRY,
  BRIDGE_LEVER,
  DOCK_EXIT,
} from '../src/customsReach.js'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
const errors = []
async function open(save) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((data) => {
    localStorage.setItem('ashen-v1', JSON.stringify(data))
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
        ((rx === 23 && ry === 8) || (rx === 43 && ry === 47))
      ) {
        const now = performance.now(),
          f = (window.customsFrame ??= { shadows: [] })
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
  }, save)
  await page.goto(url)
  await page.waitForSelector('#hud')
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('k')
  await page.clock.runFor(150)
  return page
}
const saved = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
const frame = (p) => p.evaluate(() => window.customsFrame)
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.55)
async function move(page, goal, extra = []) {
  const p = (await frame(page)).player,
    dx = goal.x - p.x,
    dy = goal.y - p.y
  const keys = [
    ...(Math.abs(dx) > 1.5 && Math.abs(dx) >= Math.abs(dy) * 0.48
      ? [dx > 0 ? 'd' : 'a']
      : []),
    ...(Math.abs(dy) > 1.5 && Math.abs(dy) >= Math.abs(dx) * 0.48
      ? [dy > 0 ? 's' : 'w']
      : []),
    ...extra,
  ]
  for (const k of keys) await page.keyboard.down(k)
  await page.clock.runFor(70)
  for (const k of keys) await page.keyboard.up(k)
}
async function waypoint(page, p, goal) {
  const tasks = (await saved(page)).ironholdTasks
  return nextWaypoint(p, goal, (x, y) =>
    [
      [0, 0],
      [6, 0],
      [-6, 0],
      [0, 6],
      [0, -6],
    ].some(([dx, dy]) =>
      ironholdBlocked(x + dx, y + dy, false, {
        ...tasks,
        tollBarrierOpen: true,
      }),
    ),
  )
}
async function walk(page, goal, stop = 13) {
  for (let i = 0; i < 260; i++) {
    const p = (await frame(page)).player
    if (dist(p, goal) <= stop) return
    await move(page, await waypoint(page, p, goal))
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
async function fight(page, until) {
  for (let i = 0; i < 850; i++) {
    if (await until()) return
    const f = await frame(page),
      p = f.player
    const foe = f.shadows
      .filter((s) => dist(s, p) > 12)
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
    if (!foe) {
      await page.clock.runFor(100)
      continue
    }
    await page.keyboard.down('j')
    await aim(page, foe)
    await move(page, dist(foe, p) > 30 ? await waypoint(page, p, foe) : p, [
      ...(i % 5 === 0 ? ['q'] : []),
      ...(i % 7 === 0 ? ['e'] : []),
      ...(i % 11 === 0 ? ['r'] : []),
    ])
    await page.keyboard.up('j')
  }
  assert.fail(
    'Combat: ' +
      (await page.locator('#mission span').textContent()) +
      ' at ' +
      JSON.stringify((await frame(page)).player),
  )
}
const phase = async (page) => (await saved(page)).ironholdTasks.customsPhase
const mission = (page) => page.locator('#mission span').textContent()
async function screenshot(page, name) {
  if (process.env.ASHEN_CUSTOMS_SHOTS)
    await page.screenshot({
      path: process.env.ASHEN_CUSTOMS_SHOTS + '-' + name + '.png',
      timeout: 90000,
    })
}
async function reopen(page) {
  const data = await saved(page)
  await page.close()
  return open(data)
}
try {
  // A legitimate old save after the two toll winches. All new work is driven
  // by keyboard/mouse. Save produced by the game is reopened at the dock.
  let page = await open({
    area: 'ironhold',
    ironholdStage: 'causeway',
    woodsStage: 'complete',
    chainsCut: [],
    x: -1188,
    y: -42,
    ironholdTasks: { tollWinches: ['toll-north', 'toll-south'] },
  })
  await walk(page, SALT_ENTRY, 12)
  await fight(page, async () =>
    /push the salt trolley/.test(await mission(page)),
  )
  await walk(page, { x: CART_START.x - 40, y: CART_START.y }, 10)
  await screenshot(page, 'cart')
  await page.keyboard.down('d')
  await page.clock.runFor(2400)
  await page.keyboard.up('d')
  assert.equal(await phase(page), 1, 'Guard held + real movement releases gate')
  await walk(page, { x: -1018, y: SALT_GATE.opening }, 12)
  await walk(page, SALT_EXIT, 18)
  await fight(page, async () => (await phase(page)) === 2)
  await walk(page, PUMP_ENTRY, 14)
  await fight(page, async () => (await phase(page)) === 3)
  await walk(page, BRIDGE_LEVER, 22)
  await screenshot(page, 'lever')
  assert.match(
    await page.locator('#interact').textContent(),
    /Release the dock bridge/,
  )
  await page.keyboard.press('f')
  await page.clock.runFor(250)
  assert.equal((await saved(page)).ironholdTasks.customsBridge, true)
  page = await reopen(page)
  assert.equal((await saved(page)).ironholdTasks.customsPhase, 3)
  assert.equal((await saved(page)).ironholdTasks.customsBridge, true)
  await walk(page, { x: -772, y: 305 }, 12)
  await screenshot(page, 'bridge')
  await walk(page, DOCK_EXIT, 20)
  await fight(page, async () => (await phase(page)) === 4)
  await walk(page, { x: -315, y: 0 }, 20)
  assert.match(await mission(page), /Find the ferryman/)
  assert.deepEqual(errors, [])
  console.log(
    'Customs: actual combat, guarded trolley, physical gate, lever and timber bridge, checkpoint restore and exit passed.',
  )
} finally {
  await browser.close()
}
