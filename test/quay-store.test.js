import test from 'node:test'
import assert from 'node:assert/strict'
import {IronholdGame,GANGPLANK_WINCH,SHIP_DECK,ironholdInteraction,ironholdBlocked,ironholdObjective} from '../src/ironhold.js'
import {QUAY_CRANK,QUAY_APPROACH,QUAY_STORE_STACKS,clipQuayBolt} from '../src/quayStore.js'
import {encodeBackup,decodeBackup} from '../src/releaseSave.js'
const seed=(tasks={},chains=['warehouse','crane'])=>new IronholdGame('chains',chains,{tasks:{eastPhase:1,...tasks}})
const at=(g,p)=>Object.assign(g.player,{x:p.x,y:p.y,perch:null})
const tick=(g)=>g.step(1/60,{})
test('loading court terrain has two physically connected approaches at every tide',()=>{
  for(const chains of [[],['warehouse'],['warehouse','crane']]){
    const g=seed({},chains)
    for(const stack of QUAY_STORE_STACKS)assert.equal(g.canStand(stack.x,stack.y,5),false)
    for(const route of [
      [QUAY_APPROACH,{x:1790,y:-275},QUAY_CRANK],
      [{x:1970,y:-140},{x:1970,y:-310},{x:1810,y:-310},QUAY_CRANK],
    ]){
      for(let i=1;i<route.length;i++){
        const a=route[i-1],b=route[i]
        for(let n=0;n<=100;n++){
          const x=a.x+(b.x-a.x)*n/100,y=a.y+(b.y-a.y)*n/100
          assert.ok(g.canStand(x,y,5),JSON.stringify({x,y,chains}))
        }
      }
    }
  }
})
test('cargo cover clips loaded bow lines without shielding an open flank',()=>{
  const e={x:1675,y:-280}
  const hit=clipQuayBolt(e,1675,-155)
  assert.ok(hit.covered)
  assert.equal(hit.y,-232)
  assert.equal(clipQuayBolt(e,1800,-280).covered,false)
})
test('retrieve the crank only after the authored pickets; stationary hold cannot lower the plank',()=>{
  const g=seed()
  at(g,GANGPLANK_WINCH)
  for(let i=0;i<240;i++)g.step(1/60,{f:true})
  g.takeAction('lowerGangplank')
  assert.equal(g.gangplankDown,false)
  at(g,QUAY_CRANK);tick(g)
  assert.equal(g.enemies.filter(e=>e.eastStore).length,4)
  assert.ok(g.enemies.every(e=>g.canStand(e.x,e.y,5)))
  g.takeAction('takeQuayCrank');assert.equal(g.eastCrankTaken,false)
  g.enemies.length=0;tick(g);assert.equal(g.eastStoreCleared,true)
  assert.match(ironholdObjective(g)[0],/Retrieve/)
  assert.equal(ironholdInteraction(g).action,'takeQuayCrank')
  g.takeAction('takeQuayCrank')
  assert.equal(g.eastCrankTaken,true)
  g.takeAction('lowerGangplank');assert.equal(g.gangplankDown,false)
  const raw={area:'ironhold',ironholdStage:'chains',ironholdTasks:g.savedTasks}
  const r=seed(decodeBackup(encodeBackup(raw)).ironholdTasks)
  at(r,QUAY_CRANK);tick(r)
  assert.equal(r.enemies.length,0)
  assert.equal(r.eastCrankTaken,true)
  at(r,GANGPLANK_WINCH)
  assert.equal(ironholdInteraction(r).action,'lowerGangplank')
  r.takeAction('lowerGangplank')
  assert.equal(r.gangplankDown,true)
  assert.equal(r._siteTaskReady('east'),false)
  assert.equal(ironholdBlocked(SHIP_DECK.stairs[0].x,SHIP_DECK.stairs[0].y,r.gateOpen,r.taskState),false)
})
test('old lowered-plank saves skip the new store; forged taken without clearance is normalized',()=>{
  assert.equal(seed({gangplankDown:true}).eastCrankTaken,true)
  assert.equal(seed({eastCrankTaken:true}).eastCrankTaken,false)
})
