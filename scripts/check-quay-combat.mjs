import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { nextWaypoint } from '../src/guidance.js'
import { ironholdBlocked } from '../src/ironhold.js'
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
  if (process.env.ASHEN_EAST_SHOTS)
    await page.screenshot({
      path: process.env.ASHEN_EAST_SHOTS + '-' + name + '.png',
      timeout: 90000,
    })
}
async function reopen(page) {
  const data = await saved(page)
  await page.close()
  return open(data)
}
try {
  const page=await open({
    area:'ironhold',ironholdStage:'chains',woodsStage:'complete',
    chainsCut:['warehouse','crane'],x:1800,y:-155,
    ironholdTasks:{eastPhase:1},
  })
  await walk(page,{x:1790,y:-275})
  await screenshot(page,'loading-pickets')
  await fight(page,async()=>(await saved(page)).ironholdTasks.eastStoreCleared===true)
  await walk(page,{x:1810,y:-320})
  assert.match(await page.locator('#interact').textContent(),/Take the windlass crank/)
  await page.keyboard.press('f')
  await page.clock.runFor(120)
  assert.equal((await saved(page)).ironholdTasks.eastCrankTaken,true)
  assert.deepEqual(errors,[])
  console.log('Loading court: real desktop combat and crank pickup passed.')
}finally{await browser.close()}
