import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { pathY } from '../src/campaign.js'
import { WEST_GATE_CAMPAIGN } from '../src/campaignFinalAct.js'
import {
  westEntry,
  westLaneTarget,
  chainHandle,
  chainRatchet,
  makeWestChain,
  portcullisExit,
  WEST_KEEP,
  WEST_PORTCULLIS,
} from '../src/westPass.js'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
const yAt = (x) => pathY(WEST_GATE_CAMPAIGN.path, x)
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)
const errors = []
async function open(save, mobile = false) {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1280, height: 800 },
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    offline: true,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(90000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript((save) => {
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
          f = (window.westFrame ??= { shadows: [] })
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
  await p.goto(url)
  try {
    await p.waitForSelector('#hud', { timeout: 120000 })
  } catch (error) {
    // Chromium file:// startup is occasionally slow or loses its local save.
    // Retry the same seed, never synthesize a replacement checkpoint.
    if (errors.length) throw new Error(errors.join('; '), { cause: error })
    console.log('Retrying the exact checkpoint after a slow file:// startup.')
    await p.reload()
    await p.waitForSelector('#hud', { timeout: 120000 })
  }
  await p.clock.install()
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 5000))
  return p
}
const frame = (p) => p.evaluate(() => window.westFrame)
const save = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
async function move(p, goal, extras = []) {
  const pos = (await frame(p)).player,
    dx = goal.x - pos.x,
    dy = goal.y - pos.y
  const keys = [
    ...(Math.abs(dx) > 3
      ? [dx > 0 ? 'd' : 'a']
      : []),
    ...(Math.abs(dy) > 3
      ? [dy > 0 ? 's' : 'w']
      : []),
    ...extras,
  ]
  for (const k of keys) await p.keyboard.down(k)
  // The chain follows the sloped corridor; do not drop the smaller axis
  // until it exceeds the chain's real lateral tolerance.
  const ms=Math.abs(dx)>3&&Math.abs(dy)>3
    ?Math.max(35,Math.min(100,Math.min(Math.abs(dx),Math.abs(dy))*5)):70
  await p.clock.runFor(ms)
  for (const k of keys) await p.keyboard.up(k)
}
async function walk(p, goal, stop = 14, until = () => false) {
  for (let i = 0; i < 500; i++) {
    if ((await until()) || dist((await frame(p)).player, goal) < stop) return
    await move(p, goal)
  }
  assert.fail('Cannot reach ' + JSON.stringify({ goal, frame: await frame(p) }))
}
async function aim(p, foe) {
  const {
    camera: { e, top, w, h },
  } = await frame(p)
  await p.mouse.move(
    Math.max(1, Math.min(1279, ((foe.x + e) * 1280) / w)),
    Math.max(1, Math.min(799, ((foe.y + top - 28) * 800) / h)),
  )
}
async function shot(p, name) {
  if (process.env.ASHEN_WEST_SHOTS)
    await p.screenshot({
      path: process.env.ASHEN_WEST_SHOTS + '-' + name + '.png',
      timeout: 90000,
    })
}
try {
  for (const lane of [1, 2]) {
    let p = await open({ campaign: { chapter: 12, beat: 2, layout: 2 } })
    await p.keyboard.down('k')
    await p.clock.runFor(100)
    if (lane === 1) {
      const target = { x: WEST_KEEP.left + 60, y: yAt(WEST_KEEP.left) }
      for (let i = 0; i < 45; i++) await move(p, target)
      assert.ok((await frame(p)).player.x < WEST_KEEP.left)
      assert.equal((await save(p)).campaign.westLane, undefined)
      await shot(p, 'ruin')
    }
    await walk(
      p,
      westEntry(lane, yAt),
      12,
      async () => ((await save(p)).campaign.westLane ?? 0) === lane,
    )
    assert.equal((await save(p)).campaign.westLane, lane)
    const target = westLaneTarget(lane, {}, yAt)
    for (let i = 0; i < 1000; i++) {
      if ((await save(p)).campaign.westLane === lane + 2) break
      const f = await frame(p),
        pos = f.player,
        enemy = f.shadows
          .filter((s) => dist(s, pos) > 13)
          .sort((a, b) => dist(a, pos) - dist(b, pos))[0]
      if (enemy) {
        await p.keyboard.down('j')
        await aim(p, enemy)
        await move(p, dist(enemy, pos) > 30 ? enemy : pos, [
          ...(i % 5 === 0 ? ['q'] : []),
          ...(i % 7 === 0 ? ['e'] : []),
          ...(i % 11 === 0 ? ['r'] : []),
        ])
        await p.keyboard.up('j')
      } else await move(p, target)
    }
    assert.equal(
      (await save(p)).campaign.westLane,
      lane + 2,
      JSON.stringify(await frame(p)),
    )
    const actual = await save(p)
    await p.close()
    p = await open(actual)
    await p.keyboard.down('k')
    await p.clock.runFor(100)
    await walk(
      p,
      westLaneTarget(lane + 2, {}, yAt),
      12,
      async () => (await save(p)).campaign.beat === 3,
    )
    assert.equal((await save(p)).campaign.beat, 3)
    console.log('Guardhouse lane ' + lane + ' cleared; restored and converged.')
    if (lane === 2) {
      await p.close()
      continue
    }
    const handle = chainHandle(makeWestChain(), yAt),
      ratchet = chainRatchet(yAt)
    // Attempt to pass through the closed grille along the middle of the corridor.
    const closed = { x: WEST_PORTCULLIS + 68, y: yAt(WEST_PORTCULLIS) }
    for (let i = 0; i < 150; i++) {
      await move(p, closed)
      if ((await frame(p)).player.x > WEST_PORTCULLIS - 28) break
    }
    await p.keyboard.down('d')
    await p.clock.runFor(400)
    await p.keyboard.up('d')
    assert.ok((await frame(p)).player.x < WEST_PORTCULLIS)
    await shot(p, 'closed')
    await walk(p, handle, 6)
    await p.keyboard.press('f')
    await p.clock.runFor(100)
    assert.match(await p.locator('#mission span').textContent(), /Hold Guard/)
    // Follow the physical groove rather than walking diagonally straight
    // to the end: a keyboard's full-strength Y input would otherwise overshoot
    // the shallow slope early and legitimately release the handle.
    for(let i=0;i<240&&!(await save(p)).campaign.portcullis;i++){
      const pos=(await frame(p)).player
      const x=Math.max(ratchet.x,pos.x-15)
      const offset=ratchet.y-yAt(ratchet.x)
      await move(p,{x,y:yAt(x)+offset})
      assert.match(await p.locator('#mission span').textContent(),/Hold Guard|Pass under/,JSON.stringify({pos,frame:await frame(p)}))
    }
    assert.equal(
      (await save(p)).campaign.portcullis,
      true,
      JSON.stringify({
        frame: await frame(p),
        mission: await p.locator('#mission span').textContent(),
      }),
    )
    await shot(p, 'raised')
    console.log(
      'Chain latched with keyboard; verifying exact saved checkpoint.',
    )
    const gateSave = await save(p)
    await p.close()
    p = await open(gateSave)
    await p.keyboard.down('k')
    await p.clock.runFor(100)
    await walk(
      p,
      portcullisExit(yAt),
      12,
      async () => (await save(p)).campaign.beat === 4,
    )
    assert.equal((await save(p)).campaign.beat, 4)
    await p.close()
  }
  // Touch controls really operated the chain from handle to ratchet.
  const p = await open({ campaign: { chapter: 12, beat: 3, layout: 2 } }, true)
  const cdp = await p.context().newCDPSession(p),
    stick = await p.locator('#joystick').boundingBox()
  const guard = await p
    .getByRole('button', { name: 'Guard / parry' })
    .boundingBox()
  const center = {
    id: 2,
    x: stick.x + stick.width / 2,
    y: stick.y + stick.height / 2,
  }
  const g = {
    id: 1,
    x: guard.x + guard.width / 2,
    y: guard.y + guard.height / 2,
  }
  const touch = (type, touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function touchWalk(target, done) {
    await touch('touchStart', [g, center])
    await p.clock.runFor(100)
    for (let i = 0; i < 350 && !(await done()); i++) {
      const pos = (await frame(p)).player,
        dx = target.x - pos.x,
        dy = target.y - pos.y,
        len = Math.max(1, Math.hypot(dx, dy))
      await touch('touchMove', [
        g,
        {
          ...center,
          x: center.x + (dx / len) * stick.width * 0.38,
          y: center.y + (dy / len) * stick.height * 0.38,
        },
      ])
      await p.clock.runFor(60)
    }
    await touch('touchEnd', [])
    assert.ok(await done(), JSON.stringify(await frame(p)))
  }
  await touchWalk(
    chainHandle(makeWestChain(), yAt),
    async () => await p.locator('#interact').isVisible(),
  )
  await p.locator('#interact').tap()
  await p.clock.runFor(80)
  assert.match(await p.locator('#mission span').textContent(), /Hold Guard/)
  await touchWalk(
    chainRatchet(yAt),
    async () => (await save(p)).campaign.portcullis === true,
  )
  await shot(p, 'touch')
  assert.deepEqual(errors, [])
  await p.close()
  console.log(
    'West gate: both real guardhouse routes, collision, groups, restore, physical chain and gate, desktop and touch.',
  )
} finally {
  await browser.close()
}
