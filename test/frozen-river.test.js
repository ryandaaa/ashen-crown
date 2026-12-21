import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {NORTH_CAMPAIGN} from '../src/campaignSecondAct.js'
import {RIVER_LEFT,RIVER_RIGHT,ICE_OFFSET,ICE_BREAK,riverBlocked,stoneOffset,iceStress} from '../src/frozenRiver.js'
const yAt=x=>pathY(NORTH_CAMPAIGN.path,x)
const game=(river=0,extra={})=>new CampaignGame({chapter:9,layout:2,beat:10,river,...extra})
const pos=(x,o)=>({x,y:yAt(x)+o})
const steer=(d)=>Math.max(-1,Math.min(1,d/34))
const walk=(g,t,guard=false)=>g.step(1/60,{x:steer(t.x-g.player.x),y:steer(t.y-g.player.y),guard})
test('river collision matches the two actual paths and their broken state',()=>{
  for(let x=RIVER_LEFT;x<=RIVER_RIGHT;x++){
    assert.equal(riverBlocked(x,0,false),true)
    assert.equal(riverBlocked(x,ICE_OFFSET,false),false)
    assert.equal(riverBlocked(x,ICE_OFFSET,true),true)
    assert.equal(riverBlocked(x,stoneOffset(x),false),false)
    assert.equal(riverBlocked(x,stoneOffset(x),true),false)
  }
  const g=game(2)
  Object.assign(g.player,pos(RIVER_LEFT-22,0))
  for(let i=0;i<70;i++)g.step(1/60,{x:1,space:i===0,guard:true})
  assert.ok(g.player.x<RIVER_LEFT)
})
test('fragile ice stress measures actual movement, not time or button presses',()=>{
  const a=pos(2480,ICE_OFFSET),b=pos(2510,ICE_OFFSET),c=pos(2570,ICE_OFFSET)
  assert.equal(iceStress(0,a,a,yAt,false,true,true),0)
  assert.equal(iceStress(0,a,b,yAt,true,false,false),0)
  assert.ok(iceStress(0,a,b,yAt,false,false,false)>0)
  assert.equal(iceStress(0,a,c,yAt,false,true,false),ICE_BREAK)
})
test('guarded crossing stays intact; an unguarded crossing breaks and keeps the treaty',()=>{
  const guarded=game(2)
  for(let i=0;i<600&&guarded.river===2;i++)walk(guarded,guarded.target,true)
  assert.equal(guarded.river,8)
  assert.equal(guarded.riverBroken,false)
  assert.equal(guarded.riverStress,0)
  assert.ok(guarded.items.has('treaty'))
  const reckless=game(2)
  for(let i=0;i<600&&!reckless.riverBroken;i++)walk(reckless,reckless.target)
  assert.equal(reckless.river,1)
  assert.equal(reckless.riverBroken,true)
  assert.ok(reckless.player.x<RIVER_LEFT)
  assert.ok(reckless.items.has('treaty'))
  const loaded=new CampaignGame(reckless.checkpointState())
  assert.equal(loaded.riverBroken,true)
  assert.equal(loaded.blocked(RIVER_LEFT+50,yAt(RIVER_LEFT+50)+ICE_OFFSET),true)
  // Steering the real player along the safe stone path clears the destroyed shelf.
  for(let i=0;i<1400&&loaded.river<8;i++)walk(loaded,loaded.target)
  assert.equal(loaded.river,8)
  assert.ok(loaded.player.x>RIVER_RIGHT)
  assert.ok(loaded.items.has('treaty'))
})
test('the far sentry is one actor across the crossing and its defeat persists',()=>{
  const g=game(2)
  g.step(1/60)
  assert.equal(g.enemies.filter(e=>e.wardBow).length,1)
  for(let i=0;i<100;i++)g.step(1/60,{guard:true})
  assert.equal(g.enemies.filter(e=>e.wardBow).length,1)
  g.enemies.length=0
  assert.ok(g.step(1/60).some(e=>e.type==='checkpoint'))
  assert.equal(g.riverBowDown,true)
  const loaded=new CampaignGame(g.checkpointState())
  loaded.step(1/60)
  assert.equal(loaded.enemies.filter(e=>e.wardBow).length,0)
  const far=game(8,{riverBowDown:true})
  Object.assign(far.player,far.target)
  far.step(1/60)
  assert.equal(far.enemies.filter(e=>e.wardBow).length,0)
  assert.equal(far.enemies.length,3)
})
test('a real far-bank arrow threatens an exposed ice crossing and Guard reduces it',()=>{
  const unguarded=game(2),guarded=game(2)
  for(const g of [unguarded,guarded])Object.assign(g.player,pos(2575,ICE_OFFSET))
  const run=(g,guard)=>{
    let hit=0
    for(let i=0;i<540;i++)for(const e of g.step(1/60,{guard}))if(e.type==='hurt')hit+=e.amount
    return hit
  }
  const open=run(unguarded,false),covered=run(guarded,true)
  assert.ok(open>0, 'the sentry must actually hit a stationary exposed player')
  assert.ok(covered<open)
  assert.equal(unguarded.riverBroken,false)
  assert.equal(guarded.riverStress,0)
})
test('all river saves restore legal checkpoints; prior Mathis and grain saves remain valid',()=>{
  for(let i=0;i<10;i++){
    const g=game(i),state=g.checkpointState(),reloaded=new CampaignGame(state)
    assert.deepEqual(reloaded.checkpointState(),state)
    assert.equal(reloaded.blocked(reloaded.player.x,reloaded.player.y),false)
    reloaded._respawn([])
    assert.equal(reloaded.river,i)
  }
  const invalid=readCampaignSave({chapter:9,layout:2,beat:10,river:2,riverBroken:true})
  assert.equal(invalid.river,1)
  assert.equal(readCampaignSave({chapter:9,layout:2,beat:10,river:99}).river,undefined)
  const old=new CampaignGame({chapter:9,layout:2,beat:12})
  assert.ok(old.items.has('treaty'))
  assert.match(old.beat.name,/Mathis/)
  assert.equal(new CampaignGame({chapter:9,layout:2,beat:8}).sled.hitched,false)
  assert.equal(new CampaignGame({chapter:9,layout:2,beat:11,riverBroken:true}).riverBroken,true)
})
