import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,readCampaignSave,pathY} from '../src/campaign.js'
import {NORTH_CAMPAIGN} from '../src/campaignSecondAct.js'
import {GRANARY_END,GRANARY_GATE,granaryPoint,granaryBlocked,onGranaryIce} from '../src/granaryYard.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
const seed={chapter:9,layout:2,beat:0}
const yAt=x=>pathY(NORTH_CAMPAIGN.path,x)
const pt=(x,o)=>({x,y:yAt(x)+o})
test('granary yard branches are real terrain with a gate and clipped bow lines',()=>{
 const g=new CampaignGame(seed)
 assert.equal(g.beat.kind,'collect')
 assert.ok(g.minX<-4200)
 assert.ok(g.canStand(-3490,yAt(-3490)-144,5))
 assert.ok(g.canStand(-3490,yAt(-3490)+144,5))
 assert.ok(!g.canStand(-3490,yAt(-3490),5))
 const e=pt(-3490,-145),p=pt(-3490,145)
 assert.equal(g.crossbowCover(e,p.x,p.y).covered,true)
 assert.equal(g.crossbowCover(pt(2300,0),2600,yAt(2600)),null)
 assert.equal(granaryBlocked(GRANARY_GATE.x,GRANARY_GATE.gap,10),true)
 assert.equal(granaryBlocked(GRANARY_GATE.x,GRANARY_GATE.gap,11),false)
 assert.equal(granaryBlocked(GRANARY_GATE.x,0,11),true)
})
test('solid glazed stones carry actual movement into a glide, stopped immediately by Guard or snow',()=>{
 const g=new CampaignGame({...seed,granary:{phase:6,lane:-1}})
 Object.assign(g.player,pt(-2870,119))
 for(let i=0;i<18;i++)g.step(1/60,{x:1})
 assert.ok(g.granaryGlide.x>50)
 const before=g.player.x
 for(let i=0;i<10;i++)g.step(1/60,{})
 assert.ok(g.player.x>before+4,'release must still glide')
 const stop=g.player.x
 for(let i=0;i<15;i++)g.step(1/60,{guard:true})
 assert.equal(g.granaryGlide.x,0)
 assert.ok(Math.abs(g.player.x-stop)<.1)
 Object.assign(g.player,pt(-2850,210))
 g.granaryGlide.x=110
 assert.equal(onGranaryIce(g.player.x,210),false)
 const snow=g.player.x;g.step(1/60,{})
 assert.equal(g.granaryGlide.x,0);assert.equal(g.player.x,snow)
})
test('glide cannot tunnel through the actual loading-yard pier',()=>{
 const g=new CampaignGame({...seed,granary:{phase:7,lane:1}})
 Object.assign(g.player,pt(-2550,120))
 g.granaryGlide.x=118
 for(let i=0;i<30;i++)g.step(1/60,{x:1})
 assert.ok(g.player.x<-2500)
 assert.ok(g.canStand(g.player.x,g.player.y,5))
})
test('granary checkpoints preserve branch, open gate, flour collection and the old downstream save format',()=>{
 for(const lane of [-1,1])for(let phase=0;phase<GRANARY_END;phase++){
  const state={phase,lane:phase>=3?lane:0}
  const g=new CampaignGame({...seed,granary:state})
  const p=g.checkpoint(),t=granaryPoint(state,lane,yAt)
  assert.ok(g.canStand(p.x,p.y,5),JSON.stringify(state))
  assert.ok(g.canStand(t.x,t.y,5),JSON.stringify(state))
  assert.deepEqual(new CampaignGame(g.checkpointState()).checkpointState(),g.checkpointState())
  for(const [,x,o] of t.squad??[])assert.ok(g.canStand(x,yAt(x)+o,5))
 }
 const g=new CampaignGame({...seed,granary:{phase:10,lane:1}})
 assert.equal(g.items.has('flour'),false)
 Object.assign(g.player,g.target);g.act()
 assert.equal(g.granary.phase,11)
 const next=new CampaignGame(g.checkpointState())
 assert.ok(next.canStand(GRANARY_GATE.x,yAt(GRANARY_GATE.x)+GRANARY_GATE.gap,5))
 assert.equal(next.granary.lane,1)
 const final=new CampaignGame({...seed,granary:{phase:12,lane:1}})
 Object.assign(final.player,final.target);final.act()
 assert.equal(final.index,1);assert.ok(final.items.has('flour'))
 assert.ok(new CampaignGame(final.checkpointState()).items.has('flour'))
 assert.equal(readCampaignSave({...seed,beat:1,granary:{phase:9,lane:1}}).granary,undefined)
 assert.equal(readCampaignSave({...seed,granary:{phase:9,lane:42}}).granary.phase,2)
 assert.ok(new CampaignGame({...seed,beat:2}).items.has('flour'))
 assert.equal(new CampaignGame({...seed,beat:3}).items.has('flour'),false)
})
test('both real granary routes complete the entire IX without respawn',()=>{
 for(const granarySide of [-1,1]){
  const [r]=runCampaign(seed,{granarySide,stopAfterChapter:9})
  assert.equal(r.deaths,0)
  assert.equal(r.granarySide,granarySide)
  assert.ok(r.seconds>50)
 }
})
