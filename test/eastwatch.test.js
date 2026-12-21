import test from 'node:test'
import assert from 'node:assert/strict'
import { objective } from '../src/chapter.js'
import { RoadGame, roadGoal } from '../src/road.js'
import { WATCH_POST,GATE,CART_START,CART_PLATE,fenceBlocks,pushCart } from '../src/eastwatch.js'
import { encodeBackup,decodeBackup } from '../src/releaseSave.js'

test('crossing Ember Bridge opens a separate watchyard encounter, not an immediate captain wave',()=>{
  const game=new RoadGame('bridge')
  game._beginWave(1,[])
  assert.equal(game.road,'eastwatch-watch')
  assert.equal(game.wave,-1)
  assert.equal(roadGoal(game)[1],WATCH_POST)
  assert.equal(objective(game)[1],WATCH_POST)
  assert.equal(game.enemies.length,0)
  Object.assign(game.player,WATCH_POST)
  const start=game.step(1/60,{})
  assert.ok(start.some(e=>e.type==='eastwatchCombat'))
  assert.equal(game.enemies.length,5)
  assert.equal(game.enemies.filter(e=>e.crossbowman).length,1)
  for (const e of game.enemies) game._kill(e,[])
  assert.ok(game.step(1/60,{}).some(e=>e.type==='eastwatchClear'))
  assert.equal(game.road,'eastwatch-cart')
  assert.ok(fenceBlocks(game.road,GATE.x,GATE.y))
  assert.equal(game.enemies.length,0)
})

test('weighted plate requires pushing from behind, physically opens gate, and preserves old checkpoints',()=>{
  const cart={...CART_START}
  assert.equal(pushCart(cart,{x:cart.x+40,y:cart.y},{x:1},.1,()=>false),false)
  assert.equal(cart.x,CART_START.x)
  const game=new RoadGame('eastwatch-cart')
  Object.assign(game.player,{x:game.cart.x-40,y:game.cart.y})
  for(let i=0;i<240 && game.road==='eastwatch-cart';i++) game.step(1/60,{x:1})
  assert.equal(game.road,'eastwatch-enter')
  assert.equal(fenceBlocks(game.road,GATE.x,GATE.y),false)
  assert.equal(game.open,true)
  assert.equal(game.enemies.length,0)
  const saved=decodeBackup(encodeBackup({road:game.savedRoad,x:game.player.x,y:game.player.y}))
  assert.equal(saved.road,'eastwatch-enter')
  const loaded=new RoadGame(saved.road)
  Object.assign(loaded.player,{x:GATE.x-30,y:GATE.y})
  for(let i=0;i<120 && loaded.road==='eastwatch-enter';i++) loaded.step(1/60,{x:1})
  assert.equal(loaded.road,'captain')
  loaded.step(1/60,{})
  assert.ok(loaded.enemies.some(e=>e.warden))
  assert.equal(loaded.enemies.length,3)
  assert.equal(new RoadGame('captain').road,'captain')
  assert.equal(decodeBackup(encodeBackup({road:'doors',x:0,y:0})).road,'doors')
})
