import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {FIELD_CAMPAIGN} from '../src/campaignSecondAct.js'
import {FORD_CHANNELS,FORD_NEAR,FORD_STOPS,fordBlocked,fordDrift} from '../src/bannerFord.js'
const at=(ford=0,beat=11)=>new CampaignGame({chapter:8,layout:2,beat,ford})
const yAt=x=>pathY(FIELD_CAMPAIGN.path,x)
const pos=(x,o)=>({x,y:yAt(x)+o})
const steer=d=>Math.max(-1,Math.min(1,d/34))
const walk=(g,t,guard=true)=>g.step(1/60,{x:steer(t.x-g.player.x),y:steer(t.y-g.player.y),guard})
test('the water bounds match both shallow routes; Guard and tied guide line reduce current',()=>{
  for(const c of FORD_CHANNELS){
    const x=(c.left+c.right)/2
    assert.equal(fordBlocked(x,c.offset),false)
    assert.equal(fordBlocked(x,c.offset+c.half),true)
  }
  const c=FORD_CHANNELS[1],p=pos(1960,c.offset)
  const exposed=fordDrift(p,5,yAt,.8,1)
  assert.ok(exposed>0)
  assert.ok(fordDrift({...p,guard:true},5,yAt,.8,1)<exposed)
  assert.ok(fordDrift(p,6,yAt,.8,1)<exposed)
  assert.equal(fordDrift(pos(1870,0),5,yAt,.8,1),0)
})
test('Hadda waits at the near post until the real far knot; an exact resumed save crosses',()=>{
  const g=at(3)
  Object.assign(g.player,g.target)
  assert.ok(g.act().some(e=>e.type==='checkpoint'))
  assert.equal(g.ford,4)
  for(let i=0;i<900&&g.ford===4;i++)walk(g,g.target)
  assert.equal(g.ford,5)
  assert.ok(g.player.x>FORD_CHANNELS[1].right)
  assert.ok(g.escort.x<FORD_CHANNELS[1].left)
  const before=new CampaignGame(g.checkpointState())
  Object.assign(before.player,before.target)
  assert.ok(before.act().some(e=>e.type==='checkpoint'))
  assert.equal(before.ford,6)
  const tied=new CampaignGame(before.checkpointState())
  for(let i=0;i<1600&&tied.ford===6;i++){
    walk(tied,tied.target)
    if(tied.squadStarted)tied.enemies.length=0
  }
  assert.equal(tied.ford,7)
  assert.ok(tied.escort.x>FORD_CHANNELS[1].right)
})
test('Hadda lowers her banner when separated; old field and post-ford saves remain valid',()=>{
  const g=at(0)
  g.step(1/60)
  const x=g.escort.x
  Object.assign(g.player,{x:x+165,y:g.escort.y})
  g.step(1/60)
  assert.equal(g.escort.bannerLow,true)
  assert.equal(g.escort.x,x)
  assert.match(g.objective()[0],/Stay close/)
  for(let i=0;i<FORD_STOPS.length;i++){
    const loaded=at(i)
    assert.deepEqual(new CampaignGame(loaded.checkpointState()).checkpointState(),loaded.checkpointState())
    assert.equal(loaded.blocked(loaded.player.x,loaded.player.y),false)
    loaded._respawn([])
    assert.equal(loaded.ford,i)
  }
  assert.equal(readCampaignSave({chapter:8,layout:2,beat:12,ford:5}).ford,undefined)
  assert.match(at(0,12).bossName,/Captain/)
  assert.equal(at(0,5).beat.kind,'banner-escort')
})
