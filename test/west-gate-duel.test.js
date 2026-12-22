import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, pathY } from '../src/campaign.js'
import { WEST_GATE_CAMPAIGN } from '../src/campaignFinalAct.js'
import { MUSTER_PIERS, mirrorReach, stepWestGateDuel, withinSweep } from '../src/westGateDuel.js'
const beat=WEST_GATE_CAMPAIGN.beats.findIndex(b=>b.boss==='Aled Fenn')
function fixture(hp=10){
  const game=new CampaignGame({chapter:12,beat,layout:2})
  Object.assign(game.player,game.target)
  game.step(1/60)
  const boss=game.enemies.find(e=>e.campaignBoss)
  game.enemies=[boss]
  boss.hp=hp
  // Open horizontal region of the muster yard.
  Object.assign(game.player,{x:boss.x-90,y:boss.y,invuln:0})
  game.mirrorDuel={phase:hp>6?2:3,cool:0,recovery:0}
  const events=[]
  const step=dt=>stepWestGateDuel(game,dt,events,boss)
  step(1/60)
  assert.ok(game.mirrorSweep)
  return {game,boss,events,step}
}
const resolve=(f,max=90)=>{
  for(let i=0;i<max&&f.game.mirrorSweep;i++)f.step(1/60)
  assert.equal(f.game.mirrorSweep,null)
}
test('Aled commits to a physical lane, not a remote damage zone at the end of the tell',()=>{
  const f=fixture(),{game,boss,step,events}=f
  const sweep=game.mirrorSweep,origin=boss.x
  assert.equal(sweep.width,24)
  assert.equal(withinSweep(game.player,sweep),true)
  step(sweep.windup)
  assert.equal(boss.x,origin)
  assert.equal(game.player.hp,100)
  step(1/60)
  assert.ok(boss.x<origin)
  assert.equal(game.player.hp,100)
  resolve(f)
  assert.equal(game.player.hp,88)
  assert.equal(events.filter(e=>e.type==='hurt').length,1)
  assert.ok(boss.x<game.player.x)
  assert.ok(boss.mirrorExposed)
})
test('a sidestep behind the committed blade gives an opening without damage',()=>{
  const f=fixture(6),{game,boss,step}=f
  const sweep=game.mirrorSweep,origin={x:boss.x,y:boss.y}
  assert.equal(sweep.width,34)
  game.player.y+=55
  assert.equal(withinSweep(game.player,sweep),false)
  resolve(f)
  assert.equal(game.player.hp,100)
  assert.ok(boss.x<origin.x-80)
  assert.equal(boss.mirrorExposed,true)
  // Even the third frontal combo is no longer blocked while open.
  const hp=boss.hp
  game._hitEnemy(boss,2,0,{x:1,y:0},[],{combo:3,originX:boss.x-100,originY:boss.y})
  assert.equal(boss.hp,hp-2)
  step(0.9);step(1/60)
  assert.equal(boss.mirrorExposed,false)
})
test('a held guard stops the real charge; perfect parry consumes its window and can finish Aled',()=>{
  const f=fixture(),{game,boss,events}=f
  game.player.guard=true
  resolve(f)
  assert.equal(game.player.hp,100)
  assert.equal(boss.hp,10)
  assert.equal(events.filter(e=>e.type==='block').length,1)
  assert.ok(boss.x>game.player.x-10)
  const finishing=fixture(2)
  finishing.game.player.guard=true
  finishing.game._s.parryTimer=0.2
  resolve(finishing)
  assert.equal(finishing.boss.hp,0)
  assert.equal(finishing.game._s.parryTimer,0)
  assert.equal(finishing.events.filter(e=>e.type==='death').length,1)
})
test('real displacement cancels the old tell, and a wall clips the body footprint',()=>{
  const f=fixture(),{game,boss,step}=f
  boss.y+=8
  step(1/60)
  assert.equal(game.mirrorSweep,null)
  assert.equal(boss.mirrorExposed,true)
  assert.equal(game.player.hp,100)
  const wall={canStand:(x,y,r)=>x+r<50}
  assert.equal(mirrorReach(wall,{x:0,y:0},1,0,153),36)
})
test('checkpoint restore restarts the encounter rather than retaining a ghost lane',()=>{
  const {game}=fixture()
  const restored=new CampaignGame(game.checkpointState())
  assert.equal(restored.index,beat)
  assert.equal(restored.mirrorSweep,null)
  assert.equal(restored.mirrorDuel,null)
  assert.equal(restored.enemies.length,0)
  Object.assign(restored.player,restored.target)
  restored.step(1/60)
  assert.equal(restored.enemies.find(e=>e.campaignBoss).hp,19)
})

test('the two painted rank stones really block movement and a crossing sightline',()=>{
  const game=new CampaignGame({chapter:12,beat,layout:2})
  for(const p of MUSTER_PIERS){
    const y=pathY(game.data.path,p.x)+p.offset
    assert.equal(game.canStand(p.x,y,5),false)
    assert.equal(game.crossbowCover({x:p.x-45,y},p.x+45,y).covered,true)
    assert.equal(game.canStand(p.x,pathY(game.data.path,p.x),5),true)
  }
})
test('the integrated enemy loop cannot strike during its committed tell, and resumes the prior story checkpoint',()=>{
  const game=new CampaignGame({chapter:12,beat,layout:2})
  Object.assign(game.player,game.target)
  game.step(1/60)
  const boss=game.enemies.find(e=>e.campaignBoss)
  game.enemies=[boss]
  boss.hp=10
  Object.assign(game.player,{x:boss.x-36,y:boss.y,invuln:0})
  game.mirrorDuel={phase:2,cool:0,recovery:0}
  const origin=boss.x
  game.step(1/60)
  assert.ok(game.mirrorSweep)
  for(let i=0;i<35;i++)game.step(1/60)
  assert.equal(game.player.hp,100)
  assert.equal(boss.x,origin)
  for(let i=0;i<40;i++)game.step(1/60)
  assert.equal(game.player.hp,88)
  assert.ok(boss.x<origin)
  game._kill(boss,[])
  game.step(1/60)
  assert.equal(game.index,beat+1)
  assert.equal(game.mirrorSweep,null)
  assert.equal(new CampaignGame(game.checkpointState()).index,beat+1)
})
