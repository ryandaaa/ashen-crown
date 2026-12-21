import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CampaignGame, pathY, readCampaignSave } from '../src/campaign.js'
import { STAIR_WEIGHTS, STAIR_PAN, STAIR_GATE, stairPoint, stairBlocked, stairWeight, readStairBalance, stairInteraction, useStairBalance } from '../src/stairBalance.js'

const seed={chapter:7,layout:2,beat:3}
const yAt=()=>0
const act=(s,p)=>{
  const a=stairInteraction(s,stairPoint(p,yAt),yAt)
  assert.ok(a)
  useStairBalance(s,a)
}

test('two different stamped weights balance the five-mark reference in either order',()=>{
  for(const ids of [[0,1],[1,0]]){
    const s=readStairBalance({phase:1})
    for(const i of ids){act(s,STAIR_WEIGHTS[i]);act(s,STAIR_PAN)}
    assert.equal(stairWeight(s.mask),5)
    assert.equal(s.phase,2)
    assert.equal(s.carry,-1)
  }
})

test('an overloaded pan is recoverable without a reset',()=>{
  const s=readStairBalance({phase:1})
  for(const i of [0,2]){act(s,STAIR_WEIGHTS[i]);act(s,STAIR_PAN)}
  assert.equal(stairWeight(s.mask),6)
  assert.equal(s.phase,1)
  act(s,STAIR_PAN)
  assert.equal(s.carry,2)
  act(s,STAIR_WEIGHTS[2])
  act(s,STAIR_WEIGHTS[1])
  act(s,STAIR_PAN)
  assert.equal(s.phase,2)
})

test('the physical gate has a single aperture once the pan meets its tare',()=>{
  const {x, offset, opening}=STAIR_GATE
  assert.equal(stairBlocked(x,offset,false),true)
  assert.equal(stairBlocked(x,offset,true),false)
  assert.equal(stairBlocked(x,offset+opening+2,true),true)
  assert.equal(stairBlocked(x,offset-opening-2,true),true)
})

test('reload preserves the physical weights and old checkpoints remain actionable',()=>{
  const g=new CampaignGame({...seed,stair:{phase:1,mask:1,carry:1}})
  assert.deepEqual(g.checkpointState().stair,{phase:1,mask:1,carry:1})
  const p=stairPoint(STAIR_PAN,x=>pathY(g.data.path,x))
  Object.assign(g.player,p)
  assert.equal(g.act().some(e=>e.type==='checkpoint'),true)
  const reload=new CampaignGame(g.checkpointState())
  assert.equal(reload.stairOpen,true)
  assert.equal(reload.blocked(STAIR_GATE.x,pathY(reload.data.path,STAIR_GATE.x)+STAIR_GATE.offset),false)
  assert.equal(new CampaignGame(seed).stairOpen,false)
  assert.equal(new CampaignGame({...seed,beat:4}).stairOpen,true)
  assert.equal(readCampaignSave({...seed,beat:4,stair:g.stair}).stair,undefined)
})

test('malformed saves cannot duplicate a weight or unlock an unbalanced gate',()=>{
  assert.deepEqual(readStairBalance({ phase:2, mask:1, carry:0 }),{phase:1,mask:1,carry:-1})
  assert.deepEqual(readStairBalance({ phase:1, mask:17, carry:8 }),{phase:1,mask:0,carry:-1})
  assert.deepEqual(readStairBalance({ phase:0, mask:3 }),{phase:0,mask:0,carry:-1})
})

test('standing still after the landing fight cannot substitute for balancing and crossing',()=>{
  const g=new CampaignGame(seed)
  Object.assign(g.player,g.target)
  g.step(1/60)
  assert.equal(g.enemies.length,3)
  g.enemies.length=0
  g.step(1/60)
  for(let i=0;i<140;i++)g.step(.1)
  assert.equal(g.stair.phase,1)
  assert.equal(g.stairOpen,false)
  assert.equal(g.index,3)
})
