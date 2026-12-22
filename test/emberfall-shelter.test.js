import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RoadGame, bell, roadGoal, chargeTime } from '../src/road.js'
import { landscape } from '../src/world.js'
import { shelterDoor, shelterDone, shelterCount, stepShelter } from '../src/emberfallShelter.js'
// Generate the actual village collision layout, without requiring canvas in Node.
globalThis.document = { createElement: () => ({ getContext: () =>
  new Proxy({}, { get: () => () => {}, set: () => true })
}) }
landscape()
const dt=1/60
function started() {
  const g = new RoadGame('bell')
  Object.assign(g.player,bell)
  g.takeAction('ring')
  return g
}
test('evacuees walk the actual village lane and enter the bakehouse one by one',()=>{
  const g=started(), events=[]
  const starts=g.shelter.residents.map(a=>({...a}))
  for(let i=0;i<600;i++){
    stepShelter(g,dt,events)
    for(const a of [...g.shelter.residents,g.shelter.mira])
      assert.ok(g.canStand(a.x,a.y,5), 'resident body stays outside solid props')
  }
  assert.equal(shelterCount(g.shelter),2)
  assert.ok(shelterDone(g.shelter))
  assert.deepEqual(events.map(e=>e.count),[1,2])
  for(const [i,a] of g.shelter.residents.entries()){
    assert.ok(Math.hypot(a.x-shelterDoor.x,a.y-shelterDoor.y)<.5)
    assert.ok(Math.abs(a.x-starts[i].x)>400)
    assert.ok(a.stride>20)
  }
  assert.equal(g.shelter.mira.returned,true)
  assert.ok(Math.hypot(g.shelter.mira.x+189,g.shelter.mira.y-49)<.5)
})
test('a nearby living guard halts shelter movement; a cleared lane resumes it',()=>{
  const g=started(), a=g.shelter.residents[1], start=a.x
  const guard={x:a.x+20,y:a.y,hp:2}
  g.enemies.push(guard)
  for(let i=0;i<120;i++)stepShelter(g,dt,[])
  assert.equal(a.x,start)
  assert.equal(a.waiting,true)
  assert.equal(shelterCount(g.shelter),0)
  guard.hp=0
  for(let i=0;i<360;i++)stepShelter(g,dt,[])
  assert.ok(shelterDone(g.shelter))
})
test('charged ward cannot open the bridge before the street is empty',()=>{
  const g=started()
  g.pulse=3;g.charge=chargeTime
  g.step(dt,{})
  assert.equal(g.open,false)
  assert.match(roadGoal(g)[0], /0\/2 sheltered/)
  const events=[]
  for(let i=0;i<360&&!g.open;i++)events.push(...g.step(dt,{}))
  assert.equal(g.open,true)
  assert.ok(shelterDone(g.shelter))
  assert.equal(events.filter(e=>e.type==='unseal').length,1)
})
test('death during evacuation restores a clean bell checkpoint; old bridge saves stay open',()=>{
  const g=started()
  g.step(.1,{})
  g.player.hp=0
  g.step(dt,{})
  assert.equal(g.savedRoad,'bell')
  assert.equal(g.shelter,null)
  assert.equal(g.open,false)
  g.takeAction('ring')
  assert.equal(shelterCount(g.shelter),0)
  const old=new RoadGame('bridge')
  assert.equal(old.open,true)
  assert.equal(old.shelter,null)
})

test('Mira still follows the collision-safe lane if a guard delays her beyond the residents',()=>{
  const g=started()
  g.enemies.push({x:-189,y:-5,hp:2})
  for(let i=0;i<360;i++)stepShelter(g,dt,[])
  assert.ok(shelterDone(g.shelter))
  assert.equal(g.shelter.mira.waiting,true)
  g.enemies[0].hp=0
  for(let i=0;i<480;i++)stepShelter(g,dt,[])
  assert.equal(g.shelter.mira.returned,true)
  assert.ok(Math.hypot(g.shelter.mira.x+189,g.shelter.mira.y-49)<.5)
})
