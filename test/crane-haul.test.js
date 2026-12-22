import assert from 'node:assert/strict'
import {test} from 'node:test'
import {IronholdGame, CRANE_WINCHES, CRANE_METAL, ironholdBlocked, ironholdInteraction} from '../src/ironhold.js'
import {CRANE_LINES, craneCleat, haulFrame} from '../src/craneHaul.js'
import {encodeBackup,decodeBackup} from '../src/releaseSave.js'

const seed=(tasks={})=>new IronholdGame('chains',[],{tasks})
const move=(g,w)=>Object.assign(g.player,{x:w.x,y:w.y,perch:null})
const tick=g=>g.step(1/60,{})
test('both haulways are actually traversable at every tide',()=>{
  for(const w of CRANE_LINES){
    for(let i=0;i<=20;i++){
      const y=w.y+(w.endY-w.y)*i/20
      for(const dx of [-10,0,10])assert.equal(ironholdBlocked(w.x+dx,y),false)
    }
  }
})
test('standing at a winch holding F or Guard does not move the line',()=>{
  const g=seed({cranePhase:1}),w=CRANE_WINCHES[0]
  move(g,w)
  for(let i=0;i<80;i++)g.step(.1,{f:true,guard:true})
  assert.deepEqual(g.craneWinchesDone,[])
  assert.equal(ironholdInteraction(g).action,'gripCrane')
  g.takeAction('gripCrane',{id:w.id})
  for(let i=0;i<80;i++)g.step(.1,{guard:true,f:true})
  assert.equal(g.winchProgress[w.id],0)
  assert.deepEqual(g.craneWinchesDone,[])
})
test('the guide rejects an unguarded move, side exit or wrong deck; only a guarded walk completes',()=>{
  for(const w of CRANE_LINES){
    const p={x:w.x,y:w.y+(w.endY-w.y)*.5}
    assert.equal(haulFrame(w,p,w,false).released,true)
    assert.equal(haulFrame(w,{...p,x:w.x+40},w,true).released,true)
    assert.equal(haulFrame(w,{...p,perch:'crane-gantry'},w,true).released,true)
    assert.equal(haulFrame(w,p,w,true).complete,false)
    assert.equal(haulFrame(w,craneCleat(w),p,true).complete,true)
  }
})
test('the two cleats can be hauled in either order and survive backup and restore',()=>{
  for(const first of [0,1]){
    const g=seed({cranePhase:1})
    const haul=w=>{
      move(g,w)
      g.takeAction('gripCrane',{id:w.id})
      assert.equal(g.cranePull?.id,w.id)
      for(let i=0;i<400&&g.cranePull;i++)g.step(1/60,{guard:true,y:Math.sign(w.endY-w.y)})
      assert.ok(g.craneWinchesDone.includes(w.id))
    }
    haul(CRANE_WINCHES[first])
    assert.ok(g.enemies.every(e=>e.craneWave===2))
    g.enemies.length=0;tick(g)
    assert.equal(g.cranePhase,2)
    haul(CRANE_WINCHES[1-first])
    assert.equal(g.craneHookReady,true)
    assert.ok(g.tide.usableMetals().some(m=>m.id===CRANE_METAL.id))
    const data=decodeBackup(encodeBackup({area:'ironhold',ironholdStage:'chains',ironholdTasks:g.savedTasks})).ironholdTasks
    const r=seed(data)
    assert.deepEqual(r.savedTasks,g.savedTasks)
    assert.equal(r.cranePull,null)
  }
})
test('encounter groups wait for a line and cannot repeat after their saved completion',()=>{
  const g=seed(),w=CRANE_WINCHES[0]
  move(g,w);tick(g)
  assert.equal(g.craneSpawned,true)
  assert.equal(g.enemies.length,4)
  g.takeAction('gripCrane',{id:w.id})
  assert.equal(g.cranePull,null)
  g.enemies.length=0;tick(g)
  assert.equal(g.cranePhase,1)
  for(let i=0;i<80;i++)tick(g)
  assert.equal(g.enemies.length,0)
  g.craneWinchesDone=[w.id];tick(g)
  assert.equal(g.enemies.filter(e=>e.craneWave===2).length,4)
  g.enemies.length=0;tick(g)
  assert.equal(g.cranePhase,2)
  const r=seed(g.savedTasks)
  move(r,CRANE_WINCHES[1]);tick(r)
  assert.equal(r.enemies.length,0)
  r.craneWinchesDone=CRANE_WINCHES.map(w=>w.id);tick(r)
  assert.equal(r.enemies.filter(e=>e.craneWave===3).length,4)
  r.enemies.length=0;tick(r)
  assert.equal(r.cranePhase,3)
  for(let i=0;i<80;i++)tick(r)
  assert.equal(r.enemies.length,0)
})
test('the crane metal is inaccessible until aligned and spent state survives actual save',()=>{
  const g=seed()
  assert.equal(g.tide.usableMetals().some(m=>m.id===CRANE_METAL.id),false)
  const r=seed({cranePhase:3,craneWinches:CRANE_WINCHES.map(w=>w.id)})
  assert.equal(r.tide.usableMetals().some(m=>m.id===CRANE_METAL.id),true)
  r.tide.strikeMetal(r.craneMetal,[],[])
  const again=seed(r.savedTasks)
  assert.equal(again.craneMetal.used,true)
  assert.equal(again.tide.usableMetals().some(m=>m.id===CRANE_METAL.id),false)
})

test('east quay checkpoints prevent a death from replaying cleared defenders',()=>{
  const g=seed({gangplankDown:true})
  move(g,{x:1520,y:20});tick(g)
  assert.equal(g.enemies.filter(e=>e.eastWave===1).length,5)
  g.enemies.length=0;tick(g)
  assert.equal(g.eastPhase,1)
  assert.equal(g.enemies.filter(e=>e.eastWave===2).length,3)
  const payload={area:'ironhold',ironholdStage:'chains',ironholdTasks:g.savedTasks}
  const r=seed(decodeBackup(encodeBackup(payload)).ironholdTasks)
  move(r,{x:1520,y:20});tick(r)
  assert.equal(r.eastPhase,1)
  assert.ok(r.enemies.every(e=>e.eastWave===2))
  r.enemies.length=0;tick(r)
  assert.equal(r.eastPhase,2)
  r.enemies.length=0;tick(r)
  assert.equal(r.eastPhase,3)
  for(let i=0;i<80;i++)tick(r)
  assert.equal(r.enemies.length,0)
  const again=seed(r.savedTasks)
  move(again,{x:1520,y:20});tick(again)
  assert.equal(again.eastPhase,3)
  assert.equal(again.enemies.length,0)
})
