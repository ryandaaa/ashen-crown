import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { WAREHOUSE_LOFT, ironholdBlocked } from '../src/ironhold.js'
import { WAREHOUSE_LATCHES, WAREHOUSE_STAIR_EXIT, WAREHOUSE_LOFT_ENTRY, WAREHOUSE_LOFT_LANDING } from '../src/warehouseSluice.js'
import { nextWaypoint } from '../src/guidance.js'

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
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
    if (window.name !== 'warehouse-seeded') {
      window.name = 'warehouse-seeded'
      localStorage.setItem('ashen-v1', JSON.stringify(data))
    }
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, ...args) {
      if (this.canvas.isConnected && ((rx === 23 && ry === 8) || (rx === 43 && ry === 47))) {
        const now = performance.now(),
          f = (window.yardFrame ??= { shadows: [] })
        if (f.now !== now) {
          f.now = now
          f.shadows = []
        }
        if (rx === 23) f.shadows.push({ x, y })
        else {
          const mission=document.querySelector("#mission span")?.textContent??""
          const raised=/loft landing|loft stop-key|Descend the loft stair/.test(mission)
          f.player = { x, y: y + 31 + (raised ? 62 : 0) }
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
  await page.clock.runFor(100)
  return page
}
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
const frame = (p) => p.evaluate(() => window.yardFrame)
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.55)
const move = async (page, goal, extra = []) => {
  const { player: p } = await frame(page)
  const dx = goal.x - p.x,
    dy = goal.y - p.y
  const x = Math.abs(dx) > 1.5 && Math.abs(dx) >= Math.abs(dy) * 0.48
  const y = Math.abs(dy) > 1.5 && Math.abs(dy) >= Math.abs(dx) * 0.48
  const keys = [...(x ? [dx > 0 ? 'd' : 'a'] : []), ...(y ? [dy > 0 ? 's' : 'w'] : []), ...extra]
  for (const k of keys) await page.keyboard.down(k)
  await page.clock.runFor(70)
  for (const k of keys) await page.keyboard.up(k)
}
const walk = async (page, target, stop = 13) => {
  for (let i = 0; i < 240; i++) {
    const p = (await frame(page)).player
    if (dist(p, target) <= stop) return
    const wp = nextWaypoint(p, target, (x, y) =>
      [[0,0],[5,0],[-5,0],[0,5],[0,-5]].some(([dx,dy])=>ironholdBlocked(x+dx,y+dy,false,{tollBarrierOpen:true,gangplankDown:false})),
    )
    await move(page, wp)
  }
  assert.fail(
    'Cannot reach ' +
      JSON.stringify(target) +
      ' from ' +
      JSON.stringify((await frame(page)).player),
  )
}
const aim = async (page, target, lift = 0) => {
  const {
    camera: { e, top, w, h },
  } = await frame(page)
  await page.mouse.move(
    Math.max(1, Math.min(1279, ((target.x + e) * 1280) / w)),
    Math.max(1, Math.min(799, ((target.y + top - 28 - lift) * 800) / h)),
  )
}
const keyCut = async (page, latch, lift = 0) => {
  for (let i = 0; i < 16; i++) {
    if ((await saved(page)).ironholdTasks.warehouseLatches?.includes(latch.id)) return
    await page.keyboard.down('j')
    await aim(page, latch, lift)
    await page.clock.runFor(340)
    await page.keyboard.up('j')
  }
  assert.fail('Actual sword input did not cut ' + latch.id)
}
async function reload(page) {
  // Like the general standalone suite, reopen the actual saved checkpoint in
  // a fresh file:// context to avoid headless Chromium's flaky file storage.
  await page.keyboard.up('k')
  const data=await saved(page)
  assert.equal(data.area,'ironhold')
  await page.close()
  return open(data)
}
const seed = (x, y, tasks) => ({
  area: 'ironhold',
  ironholdStage: 'chains',
  woodsStage: 'complete',
  chainsCut: [],
  x,
  y,
  ironholdTasks: tasks,
})
try {
  // A completed inlet patrol is a legitimate saved checkpoint; no game state is
  // modified after initial load. Cut the real stop-key with a mouse-aimed blade.
  let page = await open(
    seed(722, -285, { warehousePhase: 1, warehouseLatches: [], warehouseSluice: false }),
  )
  assert.match(await page.locator('#mission span').textContent(), /inlet stop-key/)
  assert.equal((await saved(page)).ironholdTasks.warehouseSluice, false)
  if (process.env.ASHEN_INLET_SCREENSHOT)
    await page.screenshot({ path: process.env.ASHEN_INLET_SCREENSHOT, timeout: 10000 })
  await keyCut(page, WAREHOUSE_LATCHES[0])
  assert.equal((await saved(page)).ironholdTasks.warehouseSluice, false)
  page=await reload(page)
  assert.deepEqual((await saved(page)).ironholdTasks.warehouseLatches, ['inlet'])
  await page.close()

  // Resume the next quiet checkpoint after the loft defenders have been beaten.
  // The real stairs have to be climbed and the key aimed at in projected space.
  page = await open(
    seed(WAREHOUSE_STAIR_EXIT.x, WAREHOUSE_STAIR_EXIT.y, {
      warehousePhase: 2,
      warehouseLatches: ['inlet'],
      warehouseSluice: false,
    }),
  )
  const stair = WAREHOUSE_LOFT.stairs[0]
  await walk(page, stair, 14)
  await walk(page, {x:719,y:-515}, 6)
  await walk(page, WAREHOUSE_LOFT_ENTRY, 6)
  await walk(page, WAREHOUSE_LOFT_LANDING, 10)
  await walk(page,{x:840,y:-485},16)
  await walk(page, WAREHOUSE_LATCHES[1], 30)
  assert.match(await page.locator('#mission span').textContent(), /loft stop-key/)
  if (process.env.ASHEN_LOFT_SCREENSHOT)
    await page.screenshot({ path: process.env.ASHEN_LOFT_SCREENSHOT, timeout: 10000 })
  await keyCut(page, WAREHOUSE_LATCHES[1], WAREHOUSE_LOFT.elevation)
  assert.equal((await saved(page)).ironholdTasks.warehouseSluice, true)
  page=await reload(page)
  assert.deepEqual((await saved(page)).ironholdTasks.warehouseLatches, ['inlet', 'loft'])
  assert.equal((await saved(page)).ironholdTasks.warehousePhase, 2)
  // Actual reload returns Kael to the stair foot; the remaining east-side
  // patrol is not skipped and can be defeated through the normal controls.
  await walk(page, { x: 740, y: -355 }, 20)
  for (let i = 0; i < 540; i++) {
    if ((await saved(page)).ironholdTasks.warehousePhase === 3) break
    const f = await frame(page),
      p = f.player
    const foe = f.shadows.filter((s) => dist(s, p) > 12).sort((a, b) => dist(a, p) - dist(b, p))[0]
    if (!foe) {
      await page.clock.runFor(100)
      continue
    }
    await page.keyboard.down('j')
    await aim(page, foe)
    const goal =
      dist(foe, p) > 30
        ? nextWaypoint(p, foe, (x, y) => ironholdBlocked(x, y, false, { tollBarrierOpen: true }))
        : p
    await move(page, goal, [
      ...(i % 5 === 0 ? ['q'] : []),
      ...(i % 7 === 0 ? ['e'] : []),
      ...(i % 11 === 0 ? ['r'] : []),
    ])
    await page.keyboard.up('j')
  }
  assert.equal((await saved(page)).ironholdTasks.warehousePhase, 3)
  if (process.env.ASHEN_FLOOD_SCREENSHOT)
    await page.screenshot({ path: process.env.ASHEN_FLOOD_SCREENSHOT, timeout: 10000 })
  await walk(page, { x: 1010, y: -310 }, 24)
  for (let i = 0; i < 16; i++) {
    if ((await saved(page)).chainsCut.includes('warehouse')) break
    await page.keyboard.down('q')
    await aim(page, { x: 1060, y: -310 })
    await page.clock.runFor(250)
    await page.keyboard.up('q')
    await page.clock.runFor(250)
  }
  assert.ok((await saved(page)).chainsCut.includes('warehouse'))
  assert.deepEqual(errors, [])
  console.log(
    'Warehouse: actual aimed inlet and elevated loft keys, local reload, final yard sentries and chain conduction passed.',
  )
} finally {
  await browser.close()
}
