import test from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave } from '../src/campaign.js'
import { readLashes, makeRolls, lashable, tickRoll } from '../src/rollingCargo.js'

test('deck load moves when loose, can bump an unguarded walker, and stops when braced', () => {
  const loads=makeRolls(readLashes(null),()=>0)
  const load=loads[0]
  const p={x:load.x,y:load.y,guard:false,invuln:0}
  const before=load.y
  assert.equal(lashable(loads,p),null)
  assert.equal(tickRoll(load,p,.04),'bump')
  assert.notEqual(load.y,before)
  p.y=load.y
  p.guard=true
  const paused=load.y
  assert.equal(tickRoll(load,p,.1),'braced')
  assert.equal(load.y,paused)
  assert.equal(lashable(loads,p),load)
  p.guard=false
  p.x-=70
  assert.equal(tickRoll(load,p,.04),'rolling')
  assert.notEqual(load.y,paused)
})

test('load positions survive checkpoints in layout 2; invalid progress does not skip the encounter', () => {
  const raw={chapter:4,layout:2,beat:12}
  const game=new CampaignGame({...raw,circuit:2})
  assert.equal(game.circuit,null)
  for(let i=0;i<120;i++) game.step(1/60)
  assert.equal(game.index,12)
  assert.equal(game.checkpointState().lash,undefined)
  const mark=game.target
  Object.assign(game.player,{x:mark.x,y:mark.y,guard:true})
  assert.ok(game.act().some(e=>e.type==='checkpoint'))
  const state=game.checkpointState()
  assert.equal(state.lash.filter(v=>v!==null).length,1)
  const resumed=new CampaignGame(state)
  const secured=resumed.rollingCargo.find(l=>l.tied)
  assert.ok(secured)
  assert.equal(secured.y,secured.center+state.lash[secured.id])
  for(let i=0;i<2;i++) {
    const t=resumed.target
    Object.assign(resumed.player,{x:t.x,y:t.y,guard:true})
    resumed.act()
  }
  assert.equal(resumed.index,13)
  assert.equal(resumed.checkpointState().lash,undefined)
  assert.equal(readCampaignSave({...raw,lash:[999,null,'x']}).lash,undefined)
  assert.equal(readCampaignSave({...raw,lash:[1,2,3]}).lash[2],null)
})
