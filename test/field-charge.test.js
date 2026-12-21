import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,pathY,readCampaignSave} from '../src/campaign.js'
import {FIELD_CAMPAIGN} from '../src/campaignSecondAct.js'
import {FIELD_STOPS,FIELD_BANKS,FIELD_ENTRY,OPENING_CHARGES,CHARGE_WARNING,chargeFrame,chargeContact,fieldBlocked} from '../src/fieldCharge.js'
const yAt=x=>pathY(FIELD_CAMPAIGN.path,x)
const game=(field=0,beat=0)=>new CampaignGame({chapter:8,layout:2,beat,field})
const point=(x,offset)=>({x,y:yAt(x)+offset})
test('telegraphs are warnings; only the moving rider intersects the marked rut',()=>{
  const lane=OPENING_CHARGES[0],warn=chargeFrame(lane,lane.delay+.5)
  assert.equal(warn.kind,'warning')
  assert.equal(chargeContact(warn,null,point(lane.from,lane.offset),yAt),false)
  const t=lane.delay+CHARGE_WARNING+.7
  const f=chargeFrame(lane,t),prev=chargeFrame(lane,t-.1)
  assert.equal(f.kind,'rider')
  assert.ok(f.x<prev.x)
  assert.ok(chargeContact(f,prev,point((prev.x+f.x)*.5,lane.offset),yAt))
  assert.equal(chargeContact(f,prev,point(f.x,lane.offset+35),yAt),false)
  assert.equal(chargeContact(f,prev,{...point(f.x,lane.offset),invuln:1},yAt),false)
})
test('actual field step hits once per rider, Guard lessens it, the ditch is safe',()=>{
  const lane=OPENING_CHARGES[0],x=-1450
  const run=(offset,guard)=>{
    const g=game(4),t=lane.delay+CHARGE_WARNING+(lane.from-x)/lane.speed
    Object.assign(g.player,point(x,offset))
    g.elapsed=t-.05
    let hurt=0
    for(let i=0;i<14;i++)for(const e of g.step(1/60,{guard}))if(e.type==='hurt')hurt+=e.amount
    return hurt
  }
  assert.equal(run(lane.offset,false),14)
  assert.equal(run(lane.offset,true),4)
  assert.equal(run(-110,false),0)
})
test('earth banks are physical, not only painted; exact field saves and Hadda beat remain compatible',()=>{
  for(const b of FIELD_BANKS){
    const x=(b.left+b.right)/2,g=game(3)
    assert.ok(fieldBlocked(x,b.offset))
    assert.ok(g.blocked(x,yAt(x)+b.offset))
    assert.equal(g.blocked(x,yAt(x)+b.offset-32),false)
  }
  assert.equal(game().player.x,FIELD_ENTRY.x)
  for(let f=0;f<FIELD_STOPS.length;f++){
    const g=game(f),s=g.checkpointState(),loaded=new CampaignGame(s)
    assert.deepEqual(loaded.checkpointState(),s)
    assert.equal(loaded.blocked(loaded.player.x,loaded.player.y),false)
    loaded._respawn([])
    assert.equal(loaded.field,f)
  }
  assert.equal(readCampaignSave({chapter:8,layout:2,beat:0,field:44}).field,undefined)
  assert.equal(game(0,5).beat.kind,'banner-escort')
  assert.equal(game(0,2).beat.lines[0][0],'Hadda')
})
test('the captain has a real rider lane only during the last clash',()=>{
  const g=game(0,12)
  assert.equal(g.chargeLanes.length,0)
  Object.assign(g.player,g.target)
  g.step(1/60)
  assert.equal(g.chargeLanes[0].id,'captain')
  assert.ok(g.enemies.some(e=>e.campaignBoss))
  g.enemies.length=0
  g.step(1/60)
  assert.equal(g.index,13)
  assert.equal(g.chargeLanes.length,0)
})
