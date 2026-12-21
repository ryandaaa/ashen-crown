import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {BEACON_CAMPAIGN} from '../src/beaconCathedral.js'
import {SIGNAL_STOPS,SIGNAL_HANDLE,signalBeam,signalGrip,makeSignalLever,stepSignalLever} from '../src/signalOptic.js'
const yAt=x=>pathY(BEACON_CAMPAIGN.path,x)
const at=(optic=0,beat=10,extra={})=>new CampaignGame({chapter:5,layout:2,beat,optic,...extra})
const steer=d=>Math.max(-1,Math.min(1,d/34))
test('blanking the seaward shutter clips the actual signal ray during the entire turn',()=>{
  const lever=makeSignalLever()
  const open=signalBeam(1,lever,yAt)
  assert.deepEqual(open.segments[1][1],open.reflected)
  assert.equal(open.reflected.y,open.sea.y)
  for(const phase of [2,3,4]){
    for(const progress of [0,.2,.8,1]){
      lever.progress=progress
      const beam=signalBeam(phase,lever,yAt)
      assert.equal(beam.closed,true)
      assert.equal(beam.segments.length,1)
      assert.deepEqual(beam.segments[0][1],beam.shutter)
    }
  }
  const reopened=signalBeam(5,lever,yAt)
  assert.equal(reopened.closed,false)
  assert.equal(reopened.reflected.y,reopened.hill.y)
})
test('the cam lever follows actual displacement with Guard; standing and tapping do not turn the mirror',()=>{
  const game=at(3)
  Object.assign(game.player,game.target)
  assert.ok(game.act().some(e=>e.type==='notice'))
  for(let i=0;i<200;i++)game.step(1/60,{guard:true})
  assert.equal(game.signalLever.progress,0)
  assert.equal(game.optic,3)
  assert.deepEqual(game.act(),[])
  for(let i=0;i<15;i++)game.step(1/60,{y:1})
  assert.equal(game.signalLever.engaged,false)
  assert.equal(game.signalLever.progress,0)
  Object.assign(game.player,game.target)
  game.act()
  for(let i=0;i<500&&game.optic===3;i++){
    const t=game.target
    game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
  }
  assert.equal(game.optic,4)
  assert.equal(signalBeam(4,game.signalLever,yAt).closed,true)
  assert.equal(signalBeam(4,game.signalLever,yAt).progress,1)
})
test('a loose lever releases when Kael leaves the guide; no distant interaction',()=>{
  const l=makeSignalLever(),p={x:SIGNAL_HANDLE.x,y:yAt(SIGNAL_HANDLE.x)+SIGNAL_HANDLE.from}
  signalGrip(l,p)
  const away={x:p.x+50,y:p.y+30}
  assert.equal(stepSignalLever(l,away,p,yAt,true),'released')
  assert.equal(l.progress,0)
  const g=at(3)
  assert.equal(g.prompt(),null)
  assert.deepEqual(g.act(),[])
})
test('optic checkpoints and legacy circuit saves maintain blanking and the original reveal sequence',()=>{
  for(let i=0;i<SIGNAL_STOPS.length;i++){
    const g=at(i),loaded=new CampaignGame(g.checkpointState())
    assert.deepEqual(g.checkpointState(),loaded.checkpointState())
    assert.equal(loaded.blocked(loaded.player.x,loaded.player.y),false)
    assert.equal(loaded.signalLever.engaged,false)
    loaded._respawn([])
    assert.equal(loaded.optic,i)
  }
  const old=readCampaignSave({chapter:5,layout:2,beat:10,circuit:2})
  assert.equal(old.optic,1)
  assert.equal(old.circuit,undefined)
  assert.equal(at(0,11).beat.boss,'Crown Signalman')
  assert.match(at(0,13).beat.lines[0][1],/Mira/)
})
