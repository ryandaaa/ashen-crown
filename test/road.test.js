import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  RoadGame,
  roadAction,
  roadGoal,
  courier,
  bell,
  bakehouse,
  chargeTime,
} from '../src/road.js'
import { scout, storyAt } from '../src/story.js'

const DT = 1 / 60
const count = (events, type) => events.filter((e) => e.type === type).length

test('stage checkpoints place the hero, and unknown stages fall back to Mira', () => {
  const b = new RoadGame('bell')
  assert.deepEqual([b.player.x, b.player.y], [45, 82])
  const g = new RoadGame('nope')
  assert.equal(g.road, 'mira')
  assert.deepEqual([g.player.x, g.player.y], [0, 0])
})

test('the bridge is closed before the bridge stage and open after it', () => {
  assert.equal(new RoadGame('bell').open, false)
  assert.equal(new RoadGame('bridge').open, true)
})

test('death respawns the hero at the current stage checkpoint', () => {
  const g = new RoadGame('courier')
  g.player.x = 300
  g.player.hp = 0
  const events = g.step(DT, {})
  assert.equal(count(events, 'respawn'), 1)
  assert.deepEqual([g.player.x, g.player.y], [-266, 73])
  assert.equal(events.find((e) => e.type === 'respawn').x, -266)
})

test('bandage heals the hero and moves the road to the sixth door', () => {
  const g = new RoadGame('courier')
  g.player.hp = 40
  g.player.mana = 10
  g.takeAction('bandage')
  assert.equal(g.road, 'doors')
  assert.equal(g.player.hp, 100)
  assert.equal(g.player.mana, 100)
})

test('the sixth door opens with or without Guard, and only then does the bell stage begin', () => {
  for (const guard of [false, true]) {
    const g = new RoadGame('doors')
    Object.assign(g.player, { x: bakehouse.x + 30, y: bakehouse.y, guard })
    const script = roadAction(g)
    assert.equal(script.action, 'knock')
    assert.ok(script.lines.length >= 3)
    assert.equal(script.effect.type, 'knock')
    assert.equal(script.effect.x, bakehouse.x - 22)
    assert.equal(script.effect.y, bakehouse.y - 18)
    g.takeAction(script.action)
    assert.equal(g.road, 'bell')
  }
})

test('the bakehouse window speaks on the bridge stage, and post-chapter revisit leads to leaving the sword', () => {
  const b = new RoadGame('bridge')
  Object.assign(b.player, { x: bakehouse.x, y: bakehouse.y })
  assert.equal(roadAction(b).name, 'Answer the window')
  assert.equal(roadAction(b).action, undefined)

  const o = new RoadGame('orders')
  o.finished = true
  Object.assign(o.player, { x: bakehouse.x, y: bakehouse.y })
  const first = roadAction(o)
  assert.equal(first.name, 'Knock on the bakehouse door')
  assert.equal(first.action, 'revisit')
  assert.ok(first.lines.length >= 2)
  o.takeAction(first.action)
  assert.equal(o.bakehouseRevisited, true)
  assert.equal(o.swordLeft, false)

  const second = roadAction(o)
  assert.equal(second.name, 'Leave the sword at the door')
  assert.equal(second.action, 'leaveSword')
  assert.deepEqual(second.lines, [
    ['Kael', 'Your sister carried this to the west gate. It should come home.'],
  ])
  o.takeAction(second.action)
  assert.equal(o.swordLeft, true)
  assert.equal(roadAction(o), null)
})

test('courier dialogue plants the two swords and Mira after dialogue ends with the doors line', () => {
  const c = new RoadGame('courier')
  Object.assign(c.player, { x: courier.x, y: courier.y })
  const accountLines = roadAction(c).lines
  const linenIdx = accountLines.findIndex(
    ([speaker, line]) => speaker === 'Kael' && line.includes('bakehouse linen'),
  )
  assert.ok(linenIdx >= 0)
  assert.deepEqual(accountLines.slice(linenIdx + 1, linenIdx + 3), [
    ['Courier', 'Two swords on one back. Expecting company?'],
    ['Kael', 'One of them is going home.'],
  ])
  assert.equal(accountLines.length, 7)

  const after = storyAt(scout, 3, true)
  assert.equal(after.lines.length, 4)
  assert.deepEqual(after.lines.at(-1), [
    'Mira',
    'Everyone in Emberfall knows which doors to knock on.',
  ])
})

test('the well can be overheard without moving the road on', () => {
  const g = new RoadGame('doors')
  Object.assign(g.player, { x: -110, y: 140 })
  const script = roadAction(g)
  assert.equal(script.name, 'Listen at the well')
  assert.equal(script.action, undefined)
  assert.equal(g.road, 'doors')
})

test('the goal text points at the sixth door while the courier is hidden', () => {
  const g = new RoadGame('doors')
  assert.deepEqual(roadGoal(g), ['Find out who is behind the sixth door', bakehouse])
})

test('reaching the courier raids the hero, and defeating the raiders completes the rescue', () => {
  const g = new RoadGame('rescue')
  Object.assign(g.player, { x: courier.x, y: courier.y })
  const raid = g.step(DT, {})
  assert.equal(count(raid, 'raid'), 1)
  assert.equal(g.enemies.length, 4)

  for (const enemy of g.enemies) g._kill(enemy, [])
  const done = g.step(DT, {})
  assert.equal(g.road, 'courier')
  assert.equal(count(done, 'rescued'), 1)
})

test('ringing the bell starts the defence with the first raider pack and a chime', () => {
  const g = new RoadGame('bell')
  g.takeAction('ring')
  Object.assign(g.player, { x: bell.x, y: bell.y })
  const events = g.step(DT, {})
  assert.equal(g.road, 'defend')
  assert.equal(count(events, 'chime'), 1)
  assert.equal(g.enemies.length, 3)
})

test('charge builds only while the hero stands in the bell ward', () => {
  const g = new RoadGame('bell')
  g.takeAction('ring')
  g.pulse = 3
  Object.assign(g.player, { x: 600, y: 0 })
  g.step(DT, {})
  assert.equal(g.charge, 0)

  Object.assign(g.player, { x: bell.x, y: bell.y })
  g.step(DT, {})
  assert.ok(g.charge > 0)
})

test('finishing the charge with no raiders unseals the bridge and heals', () => {
  const g = new RoadGame('bell')
  g.takeAction('ring')
  g.pulse = 3
  // Let the residents reach the real shelter before testing the final charge tick.
  for (let i = 0; i < 360; i++) g.step(DT, {})
  assert.ok(g.shelter.residents.every(a => a.sheltered))
  g.charge = chargeTime - 0.05
  g.player.hp = 50
  Object.assign(g.player, { x: bell.x, y: bell.y })
  const events = g.step(0.1, {})
  assert.equal(g.road, 'bridge')
  assert.equal(count(events, 'unseal'), 1)
  assert.ok(Math.abs(g.player.hp - 72) < 1, 'heals 22 plus passive regen')
  assert.equal(g.open, true)
})

test('captain stage spawns a shielded warden that ignores frontal chip damage', () => {
  const g = new RoadGame('captain')
  const events = []
  g._beginWave(1, events)
  assert.equal(g.enemies.length, 3)
  const w = g.enemies.find((e) => e.warden)
  assert.equal(w.warden, true)
  assert.equal(w.hp, 14)
  assert.equal(count(events, 'captain'), 1)

  g._hitEnemy(w, 1, 18, { x: 1, y: 0 }, events)
  assert.equal(w.hp, 14)
  assert.equal(w.shield, 2)
})

test('roadAction and roadGoal follow the stage and the ward', () => {
  const m = new RoadGame('mira')
  Object.assign(m.player, { x: scout.x, y: scout.y })
  assert.equal(roadAction(m).action, 'rescue')

  const b = new RoadGame('bell')
  Object.assign(b.player, { x: bell.x, y: bell.y })
  assert.equal(roadAction(b).action, 'ring')
  b._spawnEnemy(300, 300)
  assert.equal(roadAction(b), null, 'no action while enemies are present')

  const d = new RoadGame('bell')
  d.takeAction('ring')
  d.pulse = 3
  Object.assign(d.player, { x: 600, y: 0 })
  assert.deepEqual(roadGoal(d), ['Return to the circle · 16s', bell])
  Object.assign(d.player, { x: bell.x, y: bell.y })
  assert.deepEqual(roadGoal(d), ['Hold the circle · 16s', null])
})

test('storm bell uses reachable bridge pickets and a parry returns a bolt into the ward', () => {
  const game = new RoadGame('bell')
  Object.assign(game.player, bell)
  game.takeAction('ring')
  game.step(DT, {})
  const archer = game.enemies.find((enemy) => enemy.wardBow)
  assert.ok(archer && game.canStand(archer.x, archer.y, 6))
  assert.equal(game.savedRoad, 'bell')
  const events = []
  for (let tick = 0; tick < 250 && !archer.warning; tick++) {
    events.push(...game.step(DT, {}))
  }
  assert.ok(events.some((event) => event.type === 'crossbowWarn'))
  assert.equal(archer.warning.kind, 'line')
  const line = { ...archer.warning }
  assert.ok(line.tx < archer.x, 'warns toward the player in the ward')
  for (let tick = 0; tick < 200 && archer.warning.progress < 0.9; tick++) game.step(DT, {})
  const charge = game.charge
  let back
  for (let tick = 0; tick < 20 && !back; tick++) {
    const e = game.step(DT, { guard: true })
    back = e.find((event) => event.type === 'wardReturn')
  }
  assert.ok(back, 'timed Guard returns the bolt instead of chipping the player')
  assert.equal(archer.hp, 0)
  assert.ok(game.charge - charge >= 2.25)
  assert.equal(game.open, false)
})

test('stepping away from a committed shot does not make the archer retarget', () => {
  const game = new RoadGame('bell')
  Object.assign(game.player, bell)
  game.takeAction('ring')
  game.step(DT, {})
  const archer = game.enemies.find((enemy) => enemy.wardBow)
  for (let tick = 0; tick < 250 && !archer.warning; tick++) game.step(DT, {})
  assert.equal(archer.warning?.kind, 'line')
  const { tx, ty } = archer.warning
  game.player.y += 45
  const events = []
  for (let tick = 0; tick < 90; tick++) {
    events.push(...game.step(DT, {}))
    if (events.some((event) => event.type === 'crossbowShot')) break
  }
  const shot = events.find((event) => event.type === 'crossbowShot')
  assert.ok(shot)
  assert.deepEqual([shot.tx, shot.ty], [tx, ty])
  assert.equal(archer.hp, 2)
  assert.ok(!events.some((event) => event.type === 'wardReturn'))
})

test('the bell defence still restores a clean retry on death', () => {
  const game = new RoadGame('bell')
  game.takeAction('ring')
  game.step(DT, {})
  game.player.hp = 0
  assert.ok(game.step(DT, {}).some(({ type }) => type === 'respawn'))
  assert.equal(game.road, 'bell')
  assert.equal(game.charge, 0)
  assert.equal(game.enemies.length, 0)
})

test('later picket uses a second angle and the third chime sends only swords', () => {
  const game = new RoadGame('bell')
  Object.assign(game.player, bell)
  game.takeAction('ring')
  game.step(DT, {})
  for (const charge of [5.5, 11]) {
    game.charge = charge
    game.step(DT, {})
  }
  const archers = game.enemies.filter((enemy) => enemy.wardBow)
  assert.equal(archers.length, 2)
  assert.ok(archers[1].y < archers[0].y)
  assert.ok(archers.every(({ x, y }) => game.canStand(x, y, 6)))
  assert.equal(game.enemies.length, 8)
  assert.equal(game.open, false)
})
