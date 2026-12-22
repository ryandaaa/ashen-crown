import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,readCampaignSave,pathY} from '../src/campaign.js'
import {FIELD_CAMPAIGN} from '../src/campaignSecondAct.js'
import {FIELD_ENTRY,CHARGE_WARNING,chargeFrame} from '../src/fieldCharge.js'
import {REDOUBT_END,REDOUBT_GATE,REDOUBT_TRENCH,REDOUBT_CHARGE,redoubtPoint,redoubtBlocked} from '../src/fieldRedoubt.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
const seed={chapter:8,layout:2,beat:0}
const yAt=x=>pathY(FIELD_CAMPAIGN.path,x),point=(x,o)=>({x,y:yAt(x)+o})
test('redoubt is real terrain with a narrow ditch span, alternate lanes and clipped shooting',()=>{
 const g=new CampaignGame(seed)
 assert.ok(g.minX<-4400);assert.equal(g.fieldStop,null)
 assert.ok(g.canStand(-3440,yAt(-3440)-151,5))
 assert.ok(g.canStand(-3440,yAt(-3440)+151,5))
 assert.ok(!g.canStand(-3440,yAt(-3440),5))
 assert.equal(g.crossbowCover(point(-3440,-151),-3440,yAt(-3440)+151).covered,true)
 assert.equal(redoubtBlocked(-2870,REDOUBT_TRENCH.gap,false),false)
 assert.equal(redoubtBlocked(-2870,-60,false),true)
 assert.equal(redoubtBlocked(REDOUBT_GATE.x,REDOUBT_GATE.gap,false),true)
 assert.equal(redoubtBlocked(REDOUBT_GATE.x,REDOUBT_GATE.gap,true),false)
 assert.equal(redoubtBlocked(REDOUBT_GATE.x,0,true),true)
})
test('waiting away from the lure does not open the yard gate; only the actual rider crossing does',()=>{
 const g=new CampaignGame({...seed,redoubt:{phase:7,lane:-1,open:false}})
 // Stand at a real checkpoint, not the trigger.
 for(let i=0;i<150;i++)g.step(1/60)
 assert.equal(g.redoubt.open,false);assert.equal(g.chargeLanes.length,0)
 // Approach the marked lure using actual movement input.
 for(let i=0;i<180&&g.redoubt.phase===7;i++)g.step(1/60,{x:1})
 assert.equal(g.redoubt.phase,8)
 assert.equal(g.redoubt.open,false)
 const lane=g.chargeLanes[0]
 assert.equal(lane.id,REDOUBT_CHARGE.id)
 // Step out of the lane before the physical rider gets to the gate.
 for(let i=0;i<36;i++)g.step(1/60,{y:-1,guard:true})
 assert.equal(g.redoubt.open,false)
 let crossing
 for(let i=0;i<180&&!g.redoubt.open;i++){
  const events=g.step(1/60,{guard:true})
  if(g.redoubt.open){
   crossing=chargeFrame(lane,g.elapsed)
   assert.ok(events.some(e=>e.type==='checkpoint'))
  }
 }
 assert.equal(crossing.kind,'rider')
 assert.ok(crossing.x<=REDOUBT_GATE.x)
 assert.ok(crossing.x>REDOUBT_GATE.x-25)
 assert.equal(g.redoubt.open,true)
 assert.equal(g.canStand(REDOUBT_GATE.x,yAt(REDOUBT_GATE.x)+REDOUBT_GATE.gap,5),true)
})
test('an exposed player takes real rider contact, without a time-only objective or guard invulnerability',()=>{
 const g=new CampaignGame({...seed,redoubt:{phase:8,lane:1,open:false}})
 Object.assign(g.player,point(-2675,90))
 const hp=g.player.hp
 let hit=0
 for(let i=0;i<180;i++)for(const e of g.step(1/60))if(e.type==='hurt')hit+=e.amount
 assert.equal(hit,14);assert.equal(g.player.hp,hp-14)
 assert.equal(g.redoubt.open,true)
 assert.equal(g.redoubt.phase,8,'must actually leave the marked rut')
})
test('all substages restore safely, including the armed charge and the completed old field phase zero',()=>{
 for(const lane of [-1,1])for(let phase=0;phase<REDOUBT_END;phase++){
  const state={phase,lane:phase>=3?lane:0,open:phase>8},g=new CampaignGame({...seed,redoubt:state})
  const p=g.checkpoint(),t=redoubtPoint(state,lane,yAt)
  assert.ok(g.canStand(p.x,p.y,5),JSON.stringify(state))
  assert.ok(g.canStand(t.x,t.y,5),JSON.stringify(state))
  for(const [,x,o] of t.squad??[])assert.ok(g.canStand(x,yAt(x)+o,5))
  assert.deepEqual(new CampaignGame(g.checkpointState()).checkpointState(),g.checkpointState())
 }
 const armed=new CampaignGame({...seed,redoubt:{phase:8,lane:-1,open:false}})
 assert.ok(armed.player.y<yAt(armed.player.x)+50)
 assert.equal(armed.chargeLanes[0].id,'redoubt')
 const open=new CampaignGame({...seed,redoubt:{phase:8,lane:1,open:true}})
 assert.equal(open.chargeLanes.length,0);assert.equal(open.redoubt.open,true)
 const end=new CampaignGame({...seed,redoubt:{phase:12,lane:1,open:true}})
 Object.assign(end.player,end.target);end.step(1/60)
 assert.equal(end.redoubt.phase,REDOUBT_END)
 assert.equal(end.field,0)
 assert.equal(end.index,0)
 const saved=new CampaignGame(end.checkpointState())
 assert.equal(saved.player.x,FIELD_ENTRY.x);assert.equal(saved.field,0)
 assert.equal(saved.redoubt.phase,REDOUBT_END)
 for(const field of [0,1,4,7]){
  const old=new CampaignGame({...seed,field})
  assert.equal(old.redoubt.phase,REDOUBT_END);assert.equal(old.field,field)
 }
 assert.equal(readCampaignSave({...seed,field:4,redoubt:{phase:2,lane:0}}).redoubt.phase,REDOUBT_END)
 assert.equal(readCampaignSave({...seed,beat:1,redoubt:{phase:5,lane:-1}}).redoubt,undefined)
})
test('actual simulation completes VIII through both new redoubt routes without respawn',()=>{
 for(const redoubtSide of [-1,1]){
  const [r]=runCampaign(seed,{redoubtSide,stopAfterChapter:8})
  assert.equal(r.deaths,0);assert.equal(r.redoubtSide,redoubtSide);assert.ok(r.seconds>55)
 }
})
