import test from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {WATCH_END,WATCH_RING,WATCH_CROSS,WATCH_EXIT,WATCH_BLOCKS,watchBell,watchPost,watchInvestigation,readWatch} from '../src/watchBell.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
import {encodeBackup,decodeBackup} from '../src/releaseSave.js'
const init=(watch={},beat=0)=>new CampaignGame({chapter:5,layout:2,beat,watch})
const yAt=(g,x)=>pathY(g.data.path,x)
const at=(g,x,o)=>Object.assign(g.player,{x,y:yAt(g,x)+o})
const step=(g,input={})=>g.step(1/60,input)
const iso=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.4)
test('watchhouse geometry supplies actual cover and all prelude checkpoints are walkable',()=>{
 for(const bell of [-1,1])for(let phase=0;phase<=WATCH_END;phase++){
  const g=init({phase,bell,rung:phase>WATCH_RING,mask:0})
  assert.ok(g.canStand(g.player.x,g.player.y,5),JSON.stringify({phase,bell}))
  assert.ok(g.canStand(g.target.x,g.target.y,5),JSON.stringify({phase,bell,target:g.target}))
 }
 const g=init()
 for(const b of WATCH_BLOCKS){
  const x=(b.x0+b.x1)/2,o=(b.o0+b.o1)/2
  assert.ok(!g.canStand(x,yAt(g,x)+o,5))
 }
 assert.ok(g.crossbowCover({x:-2250,y:yAt(g,-2250)-155},-2250,yAt(g,-2250)+155).covered)
})
test('both bells move the same two attackable watchmen away from the post, without teleport or death',()=>{
 for(const bell of [-1,1]){
  const g=init({phase:WATCH_RING})
  assert.equal(g.enemies.length,2)
  const originals=g.enemies.map(e=>({...e}))
  for(let i=0;i<60;i++)step(g)
  assert.equal(g.act().length,0)
  assert.deepEqual(g.enemies.map(e=>[e.x,e.y]),originals.map(e=>[e.x,e.y]))
  Object.assign(g.player,watchBell(bell,x=>yAt(g,x)))
  assert.ok(g.act().some(e=>e.type==='watchBell'))
  assert.equal(g.watch.bell,bell)
  assert.deepEqual(g.enemies.map(e=>[e.x,e.y]),originals.map(e=>[e.x,e.y]))
  assert.equal(g.watchReady,false)
  at(g,-2860,-bell*151)
  step(g)
  assert.equal(g.watch.phase,WATCH_CROSS)
  for(let i=0;i<420&&!g.watchReady;i++)step(g)
  assert.equal(g.watchReady,true)
  assert.equal(g.watchSentries.length,2)
  for(const e of g.watchSentries){
   const target=watchInvestigation(bell,e.watchSentry-1,x=>yAt(g,x))
   assert.ok(iso(e,target)<8)
   assert.equal(e.hp,e.maxHp)
  }
  Object.assign(g.player,g.target);step(g)
  assert.equal(g.watch.phase,WATCH_EXIT)
  const actual=decodeBackup(encodeBackup({campaign:g.checkpointState()}))
  const restored=new CampaignGame(actual.campaign)
  assert.equal(restored.watch.phase,WATCH_EXIT)
  assert.ok(restored.watchReady)
  assert.equal(restored.watchSentries.length,2)
  Object.assign(restored.player,restored.target);step(restored)
  assert.equal(restored.watch.phase,WATCH_EXIT+1)
  assert.equal(restored.enemies.length,0)
  assert.equal(restored.watch.mask,0,'distracted foes were not killed')
 }
})
test('approaching a watchman enables the same ordinary melee combat and defeat can bypass the bell',()=>{
 const g=init({phase:WATCH_RING})
 let e=g.enemies[0]
 Object.assign(g.player,{x:e.x-28,y:e.y})
 assert.ok(step(g).some(x=>x.type==='campaignCombat'))
 assert.equal(e.watchAlerted,true)
 for(let i=0;i<230&&g.enemies.includes(e);i++){
  Object.assign(g.player,{x:e.x-18,y:e.y})
  step(g,{attack:true,aimX:e.x,aimY:e.y,q:i%20===0,e:i%31===0})
 }
 assert.ok(!g.enemies.includes(e))
 assert.ok(g.watch.mask&1)
 e=g.enemies[0]
 for(let i=0;i<230&&g.enemies.includes(e);i++){
  Object.assign(g.player,{x:e.x-18,y:e.y})
  step(g,{attack:true,aimX:e.x,aimY:e.y,q:i%20===0,e:i%31===0})
 }
 assert.equal(g.watch.mask,3)
 assert.equal(g.watch.phase,WATCH_RING+1)
 assert.equal(g.watch.rung,false)
})
test('ring checkpoint restarts walking and old signal circuit saves keep the original objective',()=>{
 const g=init({phase:WATCH_RING})
 Object.assign(g.player,watchBell(1,x=>yAt(g,x)))
 g.act()
 step(g)
 const again=new CampaignGame(g.checkpointState())
 assert.equal(again.watch.rung,true)
 assert.equal(again.watch.bell,1)
 assert.ok(!again.watchReady)
 for(const e of again.watchSentries)assert.ok(iso(e,watchPost(e.watchSentry-1,x=>yAt(again,x)))<.01)
 const old=new CampaignGame({chapter:5,layout:2,beat:0,circuit:2})
 assert.equal(old.watch.phase,WATCH_END)
 assert.equal(old.objective()[0],'Raise the signal hood')
 assert.equal(new CampaignGame(old.checkpointState()).circuitIndex,2)
 assert.equal(readCampaignSave({chapter:5,layout:2,beat:3,watch:{phase:4,bell:1}}).watch,undefined)
 assert.equal(readWatch({phase:6,bell:1,rung:false,mask:0}).phase,WATCH_RING)
})
test('both bell choices and a real fight-only route finish the chapter, with bell routes leaving both alive',()=>{
 for(const bell of [-1,1]){
  const [r]=runCampaign({chapter:5,layout:2,beat:0},{watchBell:bell,stopAfterChapter:5})
  assert.equal(r.watchBell,bell)
  assert.equal(r.watchRung,true)
  assert.equal(r.watchMask,0)
  assert.equal(r.deaths,0)
 }
 const [r]=runCampaign({chapter:5,layout:2,beat:0},{watchFight:true,stopAfterChapter:5})
 assert.equal(r.watchRung,false)
 assert.equal(r.watchMask,3)
 assert.equal(r.deaths,0)
})
