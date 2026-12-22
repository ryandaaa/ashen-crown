import test from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {MENDER_BRIDGE as b,MENDER_END,MENDER_SLIDE,MENDER_CROSS,MENDER_BLOCKS,readMender,menderPoint} from '../src/menderYard.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
import {encodeBackup,decodeBackup} from '../src/releaseSave.js'
const init=(mender={},beat=0)=>new CampaignGame({chapter:10,layout:2,beat,mender})
const yAt=(g,x)=>pathY(g.data.path,x)
const at=(g,x,o)=>Object.assign(g.player,{x,y:yAt(g,x)+o})
const step=(g,input={})=>g.step(1/60,input)
test('menders yard has legal checkpoints, collision, and distinct authored routes',()=>{
 for(const side of [-1,1])for(let phase=0;phase<=MENDER_END;phase++){
  const g=init({phase,lane:side})
  assert.ok(g.canStand(g.player.x,g.player.y,5),JSON.stringify({phase,side}))
  const p=g.target
  assert.ok(g.canStand(p.x,p.y,5))
  if(p.action==='fight'){
   Object.assign(g.player,p);step(g)
   assert.equal(g.enemies.length,p.squad.length)
   assert.ok(g.enemies.every(e=>g.canStand(e.x,e.y,6)))
  }
 }
 const g=init()
 for(const q of MENDER_BLOCKS){
  const x=(q.x0+q.x1)/2,o=(q.o0+q.o1)/2
  assert.ok(!g.canStand(x,yAt(g,x)+o,5))
 }
 assert.ok(g.crossbowCover({x:-5520,y:yAt(g,-5520)-150},-5520,yAt(g,-5520)+150).covered)
})
test('drain opens only at the visible bridge; landing wall prevents shortcuts including dash',()=>{
 const g=init({phase:6,lane:-1})
 assert.ok(g.canStand(b.left+30,yAt(g,b.left+30)+b.from,5))
 assert.ok(!g.canStand(b.left+30,yAt(g,b.left+30)+b.to,5))
 at(g,b.left-32,b.to)
 for(let i=0;i<30;i++)step(g,{x:1,space:i===0})
 assert.ok(g.player.x<b.left)
 assert.ok(!g.canStand(-4745,yAt(g,-4745)+b.from,5))
 const ready=init({phase:7,lane:-1})
 assert.ok(ready.canStand(b.left+30,yAt(ready,b.left+30)+b.to,5))
 assert.ok(!ready.canStand(b.left+30,yAt(ready,b.left+30)+b.from,5))
 assert.ok(ready.canStand(-4745,yAt(ready,-4745)+b.to,5))
})
test('the bridge follows actual guarded feet, not idle or an unguarded walk; partial save replays at its handle',()=>{
 const g=init({phase:MENDER_SLIDE,lane:1})
 for(let i=0;i<60;i++)step(g,{guard:true})
 assert.equal(g.mender.offset,b.from)
 for(let i=0;i<20;i++)step(g,{y:1})
 assert.equal(g.mender.offset,b.from)
 at(g,b.handle,b.from)
 for(let i=0;i<35;i++)step(g,{guard:true,y:1})
 assert.ok(g.mender.offset>b.from+20&&g.mender.offset<b.to-20)
 const payload=decodeBackup(encodeBackup({campaign:g.checkpointState()}))
 const again=new CampaignGame(payload.campaign)
 assert.deepEqual(again.mender,g.mender)
 assert.ok(Math.abs(again.player.y-yAt(again,b.handle)-again.mender.offset)<.01)
 for(let i=0;i<500&&again.mender.phase===MENDER_SLIDE;i++)step(again,{guard:true,y:1})
 assert.equal(again.mender.phase,MENDER_CROSS)
 assert.equal(again.mender.offset,b.to)
 const reopened=new CampaignGame(again.checkpointState())
 assert.equal(reopened.mender.offset,b.to)
 assert.ok(reopened.canStand(b.left+30,yAt(reopened,b.left+30)+b.to,5))
})
test('bad state normalizes and earlier saves after the workshop keep item and beat',()=>{
 assert.equal(readMender({phase:7}).phase,2)
 assert.equal(readMender({phase:7,lane:-1,offset:-119}).offset,b.to)
 assert.equal(readMender({phase:6,lane:-1,offset:b.to-2.1}).offset,b.to-2.1)
 assert.equal(readCampaignSave({chapter:10,layout:2,beat:2,mender:{phase:6,lane:1}}).mender,undefined)
 const old=init({},2)
 assert.ok(old.items.has('cloth'))
 assert.equal(old.beat.kind,'textile-yard')
 const done=init({phase:MENDER_END,lane:-1})
 assert.equal(done.objective()[0],'Read the tailor’s chalk beside the shutter')
 assert.equal(new CampaignGame(done.checkpointState()).mender.phase,MENDER_END)
 const prior=new CampaignGame({chapter:10,layout:2,beat:0,circuit:1})
 assert.equal(prior.mender.phase,MENDER_END)
 assert.equal(prior.objective()[0],'Lift the loose shutter hook')
 assert.ok(prior.player.x>-4000)
 assert.equal(new CampaignGame(prior.checkpointState()).circuitIndex,1)
})
test('both real workshop routes run through the chapter without deaths',()=>{
 for(const side of [-1,1]){
  const [row]=runCampaign({chapter:10,layout:2,beat:0},{menderSide:side,stopAfterChapter:10})
  assert.equal(row.menderSide,side)
  assert.equal(row.deaths,0)
  assert.ok(row.seconds>58)
 }
})
