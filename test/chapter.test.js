import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WoodsGame, interaction, objective } from '../src/chapter.js'
import { Game } from '../src/engine.js'
import { marker } from '../src/woods.js'

test('old cleared saves unlock the forest only after the order has been read', () => {
  const game = new Game()
  game.wave = 3
  Object.assign(game.player, { x: 1035, y: 10 })
  assert.equal(interaction(game).finish, true)
  game.player.x = 1344
  assert.equal(interaction(game), null)
  game.finished = true
  assert.equal(interaction(game).action, 'enter')
})

test('losing the patrol restores the trail without advancing the shrine', () => {
  const game = new WoodsGame()
  game.player.x = -390
  game.step(1 / 60, {})
  assert.equal(game.enemies.length, 4)
  game.player.hp = 0
  game.step(1 / 60, {})
  assert.equal(game.stage, 'trail')
  assert.equal(game.enemies.length, 0)
  assert.equal(game.player.x, -560)
})

test('shrine, duel, surrender and the return to Eastwatch', () => {
  const game = new WoodsGame('shrine')
  const step = (input) => game.step(1 / 60, input)
  game.player.x = 100
  assert.equal(interaction(game).action, 'awaken')
  game.awaken()
  assert.equal(game.player.mana, 100)
  assert.equal(game.stage, 'oath-crossing')
  // The crossing and sentries are verified separately; resume at the legacy duel checkpoint.
  game.stage = 'awakened'
  game.player.x = 810
  assert.equal(interaction(game).action, 'duel')
  game.challenge()
  assert.equal(game.savedStage, 'awakened')
  for (let i = 0; i < 1200 && game.enemies.length; i++)
    step({ attack: true, q: i % 193 === 0, r: i === 10, e: i % 305 === 0 })
  assert.equal(game.stage, 'fallen')
  assert.equal(interaction(game).action, 'reveal')
  game.stage = 'complete'
  game.player.x = objective(game)[1].x
  assert.equal(interaction(game).action, 'leave')
})

test('the duel is offered with or without Guard, and Guard is not needed to fight', () => {
  for (const guard of [false, true]) {
    const game = new WoodsGame('awakened')
    Object.assign(game.player, { x: 810, guard })
    assert.equal(interaction(game).action, 'duel')
  }
})

test('Kael can inspect his grave on the way to the court, and the patch inset is shown', () => {
  const game = new WoodsGame('shrine')
  Object.assign(game.player, { x: marker.x, y: marker.y })
  const script = interaction(game)
  assert.equal(script.name, 'Inspect the grave')
  assert.equal(script.action, undefined)
  assert.ok(script.lines.some(([, , picture]) => picture === 'patch'))
})

test('after Varric falls, Guard adds a salute with a knock, and both paths reveal the signet', () => {
  const armed = new WoodsGame('fallen')
  Object.assign(armed.player, { x: 820, y: 0, guard: true })
  const salute = interaction(armed)
  assert.equal(salute.action, 'reveal')
  assert.equal(salute.effect.type, 'knock')
  assert.equal(salute.effect.row, 1)

  const bare = new WoodsGame('fallen')
  Object.assign(bare.player, { x: 820, y: 0 })
  const lowered = interaction(bare)
  assert.equal(lowered.action, 'reveal')
  assert.equal(lowered.effect, undefined)
  assert.equal(lowered.lines.at(-1)[1], 'The rings in the chapel had crowns. This one has a gate.')
})

test('the grave marker is pulled after the signet, and a saved pull is restored on load', () => {
  const game = new WoodsGame('complete')
  Object.assign(game.player, { x: marker.x, y: marker.y })
  assert.equal(interaction(game).action, 'pullMarker')
  game.pullMarker()
  assert.equal(marker.name, 'gravePulled')
  assert.equal(interaction(game), null)

  new WoodsGame('awakened', true)
  assert.equal(marker.name, 'gravePulled')
  new WoodsGame('awakened', false)
  assert.equal(marker.name, 'grave')
})

test('losing the duel preserves the oath and allows a fresh challenge', () => {
  const game = new WoodsGame('awakened')
  game.player.x = 910
  game.challenge()
  for (let i = 0; i < 1500 && game.stage === 'duel'; i++) game.step(1 / 60, {})
  assert.equal(game.stage, 'awakened')
  assert.equal(game.player.x, 820)
  assert.equal(game.player.hp, 100)
  assert.equal(game.enemies.length, 0)
  game.player.x = 915
  game.challenge()
  assert.equal(game.enemies[0].hp, 32)
})

test('the court objective points to the actual recovery earned by a late wake parry',()=>{
  const g=new WoodsGame('awakened')
  Object.assign(g.player,{x:850,y:0,mana:25})
  g.challenge()
  const boss=g.enemies[0]
  boss.hp=16
  let sawTravel=false
  const events=[]
  for(let i=0;i<180;i++){
    const w=boss.warning
    const late=typeof w?.travel==='number'&&w.travel>0.35
    if(late)sawTravel=true
    events.push(...g.step(1/60,{guard:late}))
    if(events.some(e=>e.type==='parry'))break
  }
  assert.ok(sawTravel)
  assert.ok(events.some(e=>e.type==='parry'))
  assert.equal(g.player.hp,100)
  assert.equal(objective(g)[0],'Strike while Varric recovers')
  assert.equal(g.stage,'duel')
  assert.equal(g.savedStage,'awakened')
})
