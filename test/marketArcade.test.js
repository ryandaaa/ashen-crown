import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,readCampaignSave,pathY} from '../src/campaign.js'
import {MARKET_CAMPAIGN} from '../src/campaignFinalAct.js'
import {ARCADE_BLOCKS,ARCADE_GATE,ARCADE_END,ARCADE_LAMPS,arcadeLamp,arcadeSeen,arcadeBlocked,arcadePoint,arcadeCheckpoint} from '../src/marketArcade.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
const seed={chapter:11,layout:2,beat:0}
const yAt=x=>pathY(MARKET_CAMPAIGN.path,x)
const pt=(x,o)=>({x,y:yAt(x)+o})
test('the occupied arcade is unarmed, has two real shop walks and a closed wicket',()=>{
 const g=new CampaignGame(seed)
 assert.equal(g.data.unarmed,true)
 assert.ok(g.minX<-4400)
 assert.ok(g.canStand(-3800,yAt(-3800)-156,5))
 assert.ok(g.canStand(-3800,yAt(-3800)+110,5))
 assert.ok(!g.canStand(-3800,yAt(-3800),5))
 assert.equal(arcadeBlocked(ARCADE_GATE.x,ARCADE_GATE.gap,9),true)
 assert.equal(arcadeBlocked(ARCADE_GATE.x,ARCADE_GATE.gap,10),false)
 assert.equal(arcadeBlocked(ARCADE_GATE.x,0,10),true)
 assert.ok(new CampaignGame({...seed,beat:1}).canStand(ARCADE_GATE.x,yAt(ARCADE_GATE.x)+ARCADE_GATE.gap,5))
})
test('moving inspector lanterns illuminate exposed ground, not the other side of real stock',()=>{
 const blocked=(x,y)=>arcadeBlocked(x,y-yAt(x),0)
 for(let t=0;t<15;t+=.2){
  for(const raw of ARCADE_LAMPS){
   const lamp=arcadeLamp(raw,t,yAt)
   assert.ok(arcadeSeen(pt(lamp.x,raw.side*123),t,yAt,blocked))
   assert.equal(arcadeSeen(pt(lamp.x,-raw.side*150),t,yAt,blocked),null)
  }
 }
 assert.notEqual(arcadeLamp(ARCADE_LAMPS[0],0,yAt).x,arcadeLamp(ARCADE_LAMPS[0],1,yAt).x)
})
test('inspection returns to the previous covered checkpoint without damage, failure, or loss of lane',()=>{
 const g=new CampaignGame({...seed,arcade:{phase:6,lane:1}})
 const checkpoint=g.checkpoint(),hp=g.player.hp
 const lamp=arcadeLamp(ARCADE_LAMPS[0],0,yAt)
 Object.assign(g.player,pt(lamp.x,123))
 const events=g.step(1/60,{guard:true})
 assert.deepEqual({x:g.player.x,y:g.player.y},checkpoint)
 assert.equal(g.player.hp,hp)
 assert.equal(g.arcade.phase,6)
 assert.equal(g.arcade.lane,1)
 assert.ok(events.some(e=>e.type==='notice'))
 assert.ok(!events.some(e=>e.type==='respawn'))
})
test('all arcade substages have safe restore points; wicket and both branches survive reload',()=>{
 for(const lane of [-1,1])for(let phase=0;phase<ARCADE_END;phase++){
  const s={phase,lane:phase>=2?lane:0},g=new CampaignGame({...seed,arcade:s})
  const ck=g.checkpoint()
  assert.ok(g.canStand(ck.x,ck.y,5),JSON.stringify(s))
  for(let time=0;time<15;time+=.2){
   const cover=(x,y)=>g.arcadeOccluded(x,y)
   assert.equal(arcadeSeen(ck,time,yAt,cover),null)
   assert.equal(arcadeSeen(arcadePoint(s,lane,yAt),time,yAt,cover),null)
  }
  assert.deepEqual(new CampaignGame(g.checkpointState()).checkpointState(),g.checkpointState())
 }
 const g=new CampaignGame({...seed,arcade:{phase:9,lane:1}})
 Object.assign(g.player,g.target);assert.ok(g.prompt());g.act()
 assert.equal(g.arcade.phase,10)
 const restored=new CampaignGame(g.checkpointState())
 assert.ok(restored.canStand(ARCADE_GATE.x,yAt(ARCADE_GATE.x)+ARCADE_GATE.gap,5))
 assert.equal(restored.arcade.lane,1)
 assert.equal(readCampaignSave({...seed,beat:4,arcade:{phase:9,lane:1}}).arcade,undefined)
 assert.equal(readCampaignSave({...seed,arcade:{phase:8,lane:42}}).arcade.phase,1)
})
test('actual simulation completes XI through both arcade branches without a respawn',()=>{
 for(const arcadeSide of [-1,1]){
  const [r]=runCampaign(seed,{arcadeSide,stopAfterChapter:11})
  assert.equal(r.deaths,0)
  assert.equal(r.arcadeSide,arcadeSide)
  assert.ok(r.seconds>50)
 }
})
