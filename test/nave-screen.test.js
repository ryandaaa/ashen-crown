import test from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {NAVE_END,NAVE_PIVOT,NAVE_POSTERN,NAVE_PIVOT_PHASE,naveGrip,naveLeaf,naveBlocked,readNave} from '../src/naveScreen.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
const seed={chapter:6,layout:2,beat:0}
const at=(phase,turn=0)=>new CampaignGame({...seed,nave:{phase,turn}})
const stand=(g,x,o)=>g.canStand(x,pathY(g.data.path,x)+o,5)
test('hinged screen collision matches the actual leaf and opens only its central aperture',()=>{
  const p=NAVE_PIVOT
  const closed=at(3);assert.equal(stand(closed,p.x,0),false)
  for(const t of [0,.25,.5,.75,1]){
    const state={phase:3,turn:t},q=naveLeaf(t)
    assert.equal(naveBlocked((q.x+p.x)/2,(q.offset+p.offset)/2,state),true)
  }
  const open=at(4);assert.equal(stand(open,p.x,0),true);assert.equal(stand(open,p.x,140),false)
  assert.equal(stand(open,p.x-80,p.offset),false)
})
test('the hinge only turns with real Guarded movement, releases, reverses, and resumes a partial save',()=>{
  let g=at(3);g.act();assert.equal(g.naveEngaged,true)
  for(let i=0;i<90;i++)g.step(1/60,{guard:true,space:true,q:true})
  assert.equal(g.nave.turn,0);assert.equal(g.player.dash,0)
  const steer=d=>Math.max(-1,Math.min(1,d/28))
  const follow=t=>g.step(1/60,{x:steer(t.x-g.player.x),y:steer(t.y-g.player.y),guard:true})
  for(let i=0;i<400&&g.nave.turn<.45;i++)follow(g.target)
  assert.ok(g.nave.turn>=.45)
  const first=g.nave.turn,yAt=x=>pathY(g.data.path,x)
  for(let i=0;i<150&&g.nave.turn>first-.12;i++)follow(naveGrip(Math.max(0,g.nave.turn-.1),yAt))
  assert.ok(g.nave.turn<first-.1)
  g.step(1/60,{guard:false,x:-1})
  assert.equal(g.naveEngaged,false)
  const saved=g.checkpointState(),turn=g.nave.turn;g=new CampaignGame(saved)
  assert.equal(g.nave.turn,turn);assert.equal(g.naveEngaged,false);assert.ok(g.prompt());g.act()
  for(let i=0;i<800&&g.nave.phase===3;i++)follow(g.target)
  assert.equal(g.nave.phase,4);assert.equal(g.nave.turn,1)
  const restored=new CampaignGame(g.checkpointState());assert.ok(stand(restored,NAVE_PIVOT.x,0))
})
test('the lay passage is real and the main grille needs the inside latch; checkpoints are safe, old saves remain open',()=>{
  const p=NAVE_POSTERN
  assert.equal(stand(at(8),p.x,0),false)
  assert.equal(stand(at(8),p.x,p.side),true)
  assert.equal(stand(at(9),p.x,0),true)
  for(let i=0;i<NAVE_END;i++){const g=at(i);assert.ok(g.canStand(g.player.x,g.player.y,5),'phase '+i)}
  assert.deepEqual(readNave({phase:99,turn:22}),{phase:0,turn:0})
  assert.equal(readCampaignSave({...seed,beat:1,nave:{phase:3,turn:.5}}).nave,undefined)
  for(const beat of [1,2,5,13]){
    const g=new CampaignGame({...seed,beat});assert.equal(g.naveState.turn,1);assert.equal(stand(g,p.x,0),true)
  }
})
test('the full cathedral route traverses the new nave and the existing lamp, mirrors and testimony',()=>{
  const rows=runCampaign(seed,{stopAfterChapter:6})
  assert.equal(rows.length,1);assert.equal(rows[0].deaths,0);assert.ok(rows[0].seconds>36.2)
})
