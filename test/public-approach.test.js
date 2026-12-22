import test from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {PUBLIC_DRAIN,PUBLIC_POSTERN,PUBLIC_STOPS,PUBLIC_END,publicPoint,publicBlocked} from '../src/publicApproach.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
const seed={chapter:12,layout:2,beat:0}
const gameAt=approach=>new CampaignGame({...seed,approach})
const point=(g,n)=>publicPoint(n,x=>pathY(g.data.path,x))
const stand=(g,x,o)=>g.canStand(x,pathY(g.data.path,x)+o,5)
const d=PUBLIC_DRAIN,gate=PUBLIC_POSTERN
test('the broken drain and postern are physical barriers until their actual actions',()=>{
  for(const phase of [0,3,4]){
    const g=gameAt(phase)
    assert.equal(stand(g,d.left+40,d.offset),false)
    assert.equal(publicBlocked(d.left+40,d.offset,phase),true)
  }
  for(const phase of [5,8,12]){
    const g=gameAt(phase)
    assert.equal(stand(g,d.left+40,d.offset),true)
    assert.equal(stand(g,d.left+40,0),false)
    assert.equal(stand(g,gate.x,gate.offset),phase>=9)
    assert.equal(stand(g,gate.x,0),false)
  }
})
test('carry the door from its location, movement is required and interaction away from the socket cannot place it',()=>{
  const g=gameAt(3)
  assert.equal(g.prompt(),null)
  Object.assign(g.player,point(g,3));g.act()
  assert.equal(g.approach,4);assert.equal(g.carryingTimber,true)
  for(let i=0;i<120;i++)g.step(1/60,{attack:true,space:true,q:true,e:true,r:true})
  assert.equal(g.approach,4);assert.equal(g.player.dash,0)
  assert.equal(g.prompt(),null);g.act();assert.equal(g.approach,4)
  const saved=g.checkpointState()
  const loaded=new CampaignGame(saved)
  assert.equal(loaded.carryingTimber,true);assert.ok(loaded.canStand(loaded.player.x,loaded.player.y,5))
  Object.assign(loaded.player,point(loaded,4));loaded.act()
  assert.equal(loaded.approach,5);assert.equal(loaded.carryingTimber,false)
  const again=new CampaignGame(loaded.checkpointState())
  assert.equal(stand(again,d.left+40,d.offset),true)
  assert.equal(again.approach,5)
})
test('all approach checkpoints are safe; old later chapter checkpoints open the route; old winch circuit survives',()=>{
  for(let n=0;n<PUBLIC_END;n++){
    const g=gameAt(n)
    assert.ok(g.canStand(g.player.x,g.player.y,5),'phase '+n)
    assert.equal(g.approach,n)
  }
  assert.equal(gameAt(-9).approach,0)
  assert.equal(readCampaignSave({...seed,approach:100}).approach,undefined)
  assert.equal(new CampaignGame({...seed,circuit:1}).approach,12)
  for(const beat of [1,2,3,11,13]){
    const g=new CampaignGame({...seed,beat})
    assert.equal(g.approachPhase,PUBLIC_END)
    assert.equal(stand(g,d.left+40,d.offset),true)
    assert.equal(stand(g,gate.x,gate.offset),true)
  }
})
test('the complete extended last chapter and final memory can be traversed with actual engine input',()=>{
  const rows=runCampaign(seed)
  assert.equal(rows[0].chapter,12);assert.equal(rows[0].memory,null)
  assert.ok(rows[0].seconds>36.1)
  assert.equal(rows.length,2)
  assert.ok(rows.every(r=>r.deaths===0))
})
