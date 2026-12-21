import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCrossbowman } from "../src/harbor.js"
import { CampaignGame, readCampaignSave, pathY } from '../src/campaign.js'
import { OSSUARY_STOPS, OSSUARY_SCREENS, OSSUARY_GRILLES, ossuaryPoint, lampCarried } from '../src/ossuary.js'
import { decodeBackup, encodeBackup } from '../src/releaseSave.js'

const seed={chapter:6,layout:2,beat:2}
const at=ossuary=>new CampaignGame({...seed,ossuary})
const locate=(g,p)=>Object.assign(g.player,{x:p.x,y:p.y})
const yAt=(g,x)=>pathY(g.data.path,x)

test('stone screens block the middle and leave alternating traversable apertures',()=>{
  const g=at(1)
  for(const wall of OSSUARY_SCREENS){
    assert.ok(!g.canStand(wall.x,yAt(g,wall.x),11))
    assert.ok(g.canStand(wall.x,yAt(g,wall.x)+wall.gap,11))
    assert.ok(!g.canStand(wall.x,yAt(g,wall.x)-wall.gap,11))
  }
  for(const gate of OSSUARY_GRILLES){
    assert.ok(at(gate.opens-1).blocked(gate.x,yAt(g,gate.x)))
    assert.ok(!at(gate.opens).blocked(gate.x,yAt(g,gate.x)))
  }
  const later=new CampaignGame({...seed,beat:3})
  assert.ok(!later.blocked(OSSUARY_GRILLES[1].x,yAt(later,OSSUARY_GRILLES[1].x)))
})

test('taking the lamp blocks steel and lightning until the actual bracket is reached',()=>{
  const g=at(0)
  assert.equal(g.act().length,0)
  locate(g,g.target)
  g.act()
  assert.equal(g.ossuary,1)
  assert.equal(g.carriedLamp,true)
  const first=g.cryptLamp
  const mana=g.player.mana
  const events=g.step(.05,{x:1,attack:true,q:true,e:true,r:true,shift:true,space:true})
  assert.ok(g.cryptLamp.x>first.x)
  assert.equal(g.player.mana,mana)
  assert.ok(!events.some(e=>['slash','bolt','thunder','storm'].includes(e.type)))
  for(const n of [1,2]) {
    assert.equal(g.ossuary,n)
    locate(g,g.target)
    g.step(.05)
  }
  assert.equal(g.target.action,'hang')
  assert.equal(g.act().length,0)
  locate(g,g.target)
  g.act()
  assert.equal(g.ossuary,4)
  assert.equal(g.carriedLamp,false)
  const lamp=g.cryptLamp
  g.step(.05,{x:1})
  assert.deepEqual(g.cryptLamp,lamp)
  assert.ok(g.enemies.length)
})

test('one stationary group per lit aisle; clearance unlocks its grille and survives real backup',()=>{
  for(const n of [4,9]){
    const g=at(n)
    locate(g,g.target)
    g.step(.02)
    const ids=g.enemies.map(e=>e)
    assert.equal(ids.length,n===4?3:4)
    for(let i=0;i<30;i++)g.step(.02)
    assert.equal(g.ossuary,n)
    assert.ok(g.enemies.length<=ids.length)
    assert.ok(g.enemies.every(e=>ids.includes(e)))
    g.enemies.length=0
    g.step(.02)
    assert.equal(g.ossuary,n+1)
    const restored=new CampaignGame(decodeBackup(encodeBackup({campaign:g.checkpointState()})).campaign)
    assert.equal(restored.ossuary,n+1)
    assert.equal(restored.target.action,'take')
    assert.ok(!restored.blocked(OSSUARY_GRILLES[n===4?0:1].x,yAt(restored,OSSUARY_GRILLES[n===4?0:1].x)))
  }
})

test('every ossuary checkpoint has a safe lamp and position; older choir saves are unchanged',()=>{
  for(let phase=0;phase<OSSUARY_STOPS.length;phase++){
    const g=at(phase)
    assert.ok(g.canStand(g.player.x,g.player.y,11),JSON.stringify(g.checkpoint()))
    assert.equal(Boolean(g.carriedLamp),lampCarried(phase))
    const restored=new CampaignGame(g.checkpointState())
    assert.deepEqual(restored.cryptLamp,g.cryptLamp)
    assert.equal(restored.target.name,g.target.name)
  }
  assert.equal(readCampaignSave({...seed,ossuary:1.2}).ossuary,undefined)
  assert.equal(readCampaignSave({...seed,ossuary:12}).ossuary,undefined)
  const after=new CampaignGame({...seed,beat:4,relay:2,ossuary:9})
  assert.equal(after.relay,2)
  assert.equal(after.ossuary,0)
  assert.equal(after.cryptLamp,null)
})

test('far crossbow begins before the lamp reaches its bracket; it does not duplicate after hanging',()=>{
  const g=at(6)
  locate(g,{x:-1060,y:yAt(g,-1060)})
  g.step(.02)
  assert.equal(g.enemies.filter(e=>e.crossbowman).length,1)
  const bow=g.enemies[0]
  locate(g,g.target)
  g.step(.02)
  locate(g,g.target)
  g.step(.02)
  locate(g,g.target)
  g.act()
  assert.equal(g.ossuary,9)
  locate(g,g.target)
  g.step(.02)
  assert.equal(g.enemies.filter(e=>e.crossbowman).length,1)
  assert.ok(g.enemies.includes(bow))
  assert.equal(g.enemies.length,4)
})

test('the burial screen stops the locked bolt itself, not just its drawn warning',()=>{
  for(const covered of [true,false]){
    const g=at(7)
    g.ossuaryScout=true
    const bow=createCrossbowman(-510,yAt(g,-510)-53)
    bow.wardBow=true
    g.enemies.push(bow)
    const x=covered?-887:-804
    locate(g,{x,y:yAt(g,x)+(covered?10:-30)})
    assert.equal(g.crossbowCover(bow,g.player.x,g.player.y).covered,covered)
    let warning,shot
    for(let i=0;i<240&&!shot;i++){
      const events=g.step(1/60)
      warning??=events.find(e=>e.type==='crossbowWarn')
      shot??=events.find(e=>e.type==='crossbowShot')
    }
    assert.ok(warning&&shot)
    assert.equal(shot.tx,warning.tx)
    assert.equal(shot.ty,warning.ty)
    assert.equal(g.player.hp===100,covered)
  }
})
