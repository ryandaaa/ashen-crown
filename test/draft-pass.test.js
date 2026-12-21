import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {createCrossbowman} from '../src/harbor.js'
import {BEACON_CAMPAIGN} from '../src/beaconCathedral.js'
import {DRAFT_GATE,DRAFT_OPEN,DRAFT_STOPS,DRAFT_WALLS,OPEN_HOOD,draftSheltered,draftBlocked,draftDisplacement} from '../src/draftPass.js'
const yAt=x=>pathY(BEACON_CAMPAIGN.path,x)
const at=(draft=0,beat=7)=>new CampaignGame({chapter:5,layout:2,beat,draft})
const pos=(x,o)=>({x,y:yAt(x)+o})
test('wind force comes from the exposed side, not the lee, and Guard resists it',()=>{
  const x=900,exposed=-73,lee=50
  assert.ok(draftDisplacement(x,exposed,0,1,1)>0)
  assert.equal(draftDisplacement(x,lee,0,1,1),0)
  assert.ok(draftDisplacement(x,exposed,0,1,1,true)<draftDisplacement(x,exposed,0,1,1))
  assert.equal(draftDisplacement(600,0,0,1,1),0)
  const wind=at(3),guarded=at(3),sheltered=at(3)
  Object.assign(wind.player,pos(800,-72))
  Object.assign(guarded.player,pos(800,-72))
  Object.assign(sheltered.player,pos(900,62))
  const initial=wind.player.y,leey=sheltered.player.y
  for(let i=0;i<55;i++){
    wind.step(1/60)
    guarded.step(1/60,{guard:true})
    sheltered.step(1/60)
  }
  assert.ok(wind.player.y-initial>20)
  assert.ok(guarded.player.y-initial<wind.player.y-initial)
  assert.equal(sheltered.player.y,leey)
})
test('actual windbreaks and both gate pins govern solid geometry',()=>{
  for(const w of DRAFT_WALLS){
    const x=(w.left+w.right)/2
    assert.equal(draftBlocked(x,w.offset,0),true)
    assert.equal(draftSheltered(x,w.offset+30,0),true)
    assert.equal(draftSheltered(x,w.offset-30,0),false)
  }
  const g=at(7)
  Object.assign(g.player,g.target)
  assert.ok(g.act().some(e=>e.type==='checkpoint'))
  assert.equal(g.draft,8)
  assert.equal(g.blocked(DRAFT_GATE,yAt(DRAFT_GATE)),true)
  const restore=new CampaignGame(g.checkpointState())
  assert.equal(restore.draft,8)
  Object.assign(restore.player,restore.target)
  assert.ok(restore.act().some(e=>e.type==='checkpoint'))
  assert.equal(restore.draft,DRAFT_OPEN)
  assert.equal(restore.blocked(DRAFT_GATE,yAt(DRAFT_GATE)),false)
  const x=OPEN_HOOD.left+50
  assert.equal(draftSheltered(x,0,DRAFT_OPEN-1),false)
  assert.equal(draftSheltered(x,0,DRAFT_OPEN),true)
  assert.equal(restore.blocked(x,yAt(x)+OPEN_HOOD.offset),true)
})
test('closed draft gate stops real Flash Step and does not open with elapsed time',()=>{
  const g=at(7)
  Object.assign(g.player,pos(DRAFT_GATE-30,0))
  for(let i=0;i<100;i++)g.step(1/60,{x:1,space:i===0,guard:true})
  assert.ok(g.player.x<DRAFT_GATE)
  assert.equal(g.draft,7)
  assert.equal(g.prompt(),null)
})
test('the solid windbreak also stops a real locked crossbow shot',()=>{
  const g=at(3),bow=createCrossbowman(900,yAt(900)-75)
  bow.wardBow=true
  g.enemies.push(bow)
  Object.assign(g.player,pos(900,50))
  assert.equal(g.crossbowCover(bow,g.player.x,g.player.y).covered,true)
  const hp=g.player.hp
  for(let i=0;i<380;i++)g.step(1/60,{guard:false})
  assert.equal(g.player.hp,hp)
  Object.assign(g.player,pos(900,-57))
  assert.equal(g.crossbowCover(bow,g.player.x,g.player.y).covered,false)
  // Wind may push the actor into the wall; the line on the windward side
  // still reaches them while the wall blocks the lee side.
  let hit=false
  for(let i=0;i<300;i++){
    Object.assign(g.player,pos(900,-57))
    if(g.step(1/60).some(e=>e.type==='hurt'))hit=true
  }
  assert.ok(hit)
})
test('all draft checkpoints restore safely; old saves bypass open gate and keep ember/slate story',()=>{
  for(let d=0;d<DRAFT_STOPS.length;d++){
    const g=at(d),loaded=new CampaignGame(g.checkpointState())
    assert.deepEqual(g.checkpointState(),loaded.checkpointState())
    assert.equal(loaded.blocked(loaded.player.x,loaded.player.y),false)
    loaded._respawn([])
    assert.equal(loaded.draft,d)
  }
  assert.equal(readCampaignSave({chapter:5,layout:2,beat:7,draft:99}).draft,undefined)
  assert.equal(readCampaignSave({chapter:5,layout:2,beat:8,draft:9}).draft,undefined)
  assert.equal(at(0,8).blocked(DRAFT_GATE,yAt(DRAFT_GATE)),false)
  assert.equal(at(0,3).beat.kind,'ember')
  assert.ok(at(0,9).items.has('slate'))
  assert.match(at(0,13).beat.name,/Sabin/)
})
