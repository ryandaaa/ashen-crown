import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { nextWaypoint } from '../src/guidance.js'
import { blocked, landscape } from '../src/world.js'
import { fenceBlocks, WATCH_POST } from '../src/eastwatch.js'
import {
  BANK_POST,
  STORES_POST,
  BARRIER,
  BREACH_ENTRY,
  BREACH_EXIT,
  outworkBlocks,
} from '../src/outworks.js'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
globalThis.document = {
  createElement: () => ({
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  }),
}
landscape()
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
          f = (window.outworkFrame ??= { shadows: [] })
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
const frame = (p) => p.evaluate(() => window.outworkFrame)
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.55)
const road = async (p) => (await saved(p)).road
const mission = (p) => p.locator('#mission span').textContent()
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
async function waypoint(page, p, goal) {
  const stage = await road(page)
  return nextWaypoint(p, goal, (x, y) =>
    [
      [0, 0],
      [12, 0],
      [-12, 0],
      [0, 12],
      [0, -12],
    ].some(
      ([dx, dy]) =>
        blocked(x + dx, y + dy) ||
        outworkBlocks(stage, x + dx, y + dy) ||
        fenceBlocks(stage, x + dx, y + dy),
    ),
  )
}
async function walk(page, goal, stop = 14) {
  for (let i = 0; i < 350; i++) {
    const p = (await frame(page)).player
    if (dist(p, goal) < stop) return
    await move(page, await waypoint(page, p, goal))
  }
  assert.fail(
    'Cannot reach ' +
      JSON.stringify(goal) +
      ' from ' +
      JSON.stringify((await frame(page)).player),
  )
}
async function fight(page, stage, target) {
  for (let i = 0; i < 700; i++) {
    if ((await road(page)) === stage) return
    const f = await frame(page),
      p = f.player,
      foe = f.shadows
        .filter((s) => dist(s, p) > 12)
        .sort((a, b) => dist(a, p) - dist(b, p))[0]
    if (!foe) {
      await move(page, target)
      continue
    }
    await page.keyboard.down('j')
    const { e, top, w, h } = f.camera
    await page.mouse.move(
      Math.max(1, Math.min(1279, ((foe.x + e) * 1280) / w)),
      Math.max(1, Math.min(799, ((foe.y + top - 28) * 800) / h)),
    )
    await move(page, dist(foe, p) > 30 ? await waypoint(page, p, foe) : p, [
      ...(i % 5 === 0 ? ['q'] : []),
      ...(i % 7 === 0 ? ['e'] : []),
      ...(i % 11 === 0 ? ['r'] : []),
    ])
    await page.keyboard.up('j')
  }
  assert.fail(
    'Combat failed: ' +
      (await mission(page)) +
      ' at ' +
      JSON.stringify((await frame(page)).player),
  )
}
const screenshot = async (p, name) => {
  if (process.env.ASHEN_OUTWORK_SHOTS)
    await p.screenshot({
      path: process.env.ASHEN_OUTWORK_SHOTS + '-' + name + '.png',
      timeout: 90000,
    })
}
async function reload(page) {
  const data = await saved(page)
  await page.close()
  return open(data)
}
try {
  let page = await open({ road: 'bridge', x: 602, y: -71 })
  await walk(page, { x: 660, y: -78 }, 18)
  assert.equal(await road(page), 'eastwatch-bank')
  await walk(page, BANK_POST, 16)
  await screenshot(page, 'bank')
  await fight(page, 'eastwatch-stores', BANK_POST)
  page = await reload(page)
  assert.equal(await road(page), 'eastwatch-stores')
  await walk(page, STORES_POST, 16)
  await screenshot(page, 'stores')
  await fight(page, 'eastwatch-breach', STORES_POST)
  page = await reload(page)
  await walk(page, BREACH_ENTRY, 14)
  await walk(page, { x: BARRIER.x - 28, y: BARRIER.y }, 10)
  await screenshot(page, 'barrier')
  await page.keyboard.down('d')
  await page.clock.runFor(300)
  await page.keyboard.up('d')
  assert.equal(
    await road(page),
    'eastwatch-breach',
    'ordinary walking cannot pass the cracked stockade',
  )
  await page.keyboard.down('d')
  await page.keyboard.down('Space')
  await page.clock.runFor(50)
  await page.keyboard.up('Space')
  await page.keyboard.up('d')
  assert.equal(await road(page), 'eastwatch-open')
  // Reopen the actual save from the game: the broken gate is a portable stage.
  page = await reload(page)
  assert.equal(await road(page), 'eastwatch-open')
  await screenshot(page, 'broken')
  await walk(page, BREACH_EXIT, 12)
  assert.equal(await road(page), 'eastwatch-watch')
  await walk(page, WATCH_POST, 20)
  assert.match(await mission(page), /sentries/)
  assert.deepEqual(errors, [])
  console.log(
    'Outworks: actual bridge crossing, two guarded courts, physical cover, Flash Step through stockade, checkpoint restore and existing watchyard passed.',
  )
} finally {
  await browser.close()
}
