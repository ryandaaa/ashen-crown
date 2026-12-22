import test from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave, pathY } from '../src/campaign.js'
import { encodeBackup, decodeBackup } from '../src/releaseSave.js'
import { TEXTILE_GATES,TEXTILE_BLOCKS,readTextile,textilePoint,textileWidth } from '../src/textileQuarter.js'
import { runCampaign } from '../scripts/campaign-runner.mjs'
const init=(textile={},beat=2)=>new CampaignGame({chapter:10,layout:2,beat,textile})
const tick=(g,input={})=>g.step(1/60,input)
const yAt=(g,x)=>pathY(g.data.path,x)
const at=(g,x,o)=>Object.assign(g.player,{x,y:yAt(g,x)+o})
test('the textile court is a widened, physical district with two separate lanes and two real shutters',()=>{
  const g=init()
  assert.equal(textileWidth(-3300),285)
  assert.equal(textileWidth(365),123)
  for(const b of TEXTILE_BLOCKS){
    const x=(b.x0+b.x1)/2,o=(b.o0+b.o1)/2
    assert.ok(!g.canStand(x,yAt(g,x)+o,5),b.kind)
  }
  for(const side of [-1,1])for(const x of [-3375,-3250,-3120,-2880,-2810])
    assert.ok(g.canStand(x,yAt(g,x)+side*165,5))
  const first=TEXTILE_GATES[0]
  at(g,first.x-45,first.gap)
  for(let i=0;i<30;i++)tick(g,{x:1,space:i===0})
  assert.ok(g.player.x<first.x-first.half)
  assert.equal(g.textile.phase,0)
  const open=init({phase:5,lane:-1})
  assert.ok(open.canStand(first.x,yAt(open,first.x)+first.gap,5))
  const last=TEXTILE_GATES[2]
  assert.ok(!open.canStand(last.x,yAt(open,last.x),5))
  const exit=init({phase:13,lane:-1,dyeLane:1})
  assert.ok(exit.canStand(last.x,yAt(exit,last.x),5))
})
test('authored combat spawns only in the chosen lane; each phase checkpoint is on legal ground',()=>{
  for(const lane of [-1,1])for(const dyeLane of [-1,1])for(let phase=0;phase<14;phase++){
    const g=init({phase,lane,dyeLane})
    assert.ok(g.canStand(g.player.x,g.player.y,5),JSON.stringify({phase,lane,dyeLane}))
    const p=textilePoint(g.textile,lane,x=>yAt(g,x))
    assert.ok(g.canStand(p.x,p.y,5))
    if(p.action==='fight'){
      Object.assign(g.player,p);tick(g)
      assert.equal(g.enemies.length,p.squad.length)
      assert.ok(g.enemies.every(e=>g.canStand(e.x,e.y,6)))
    }
  }
  const g=init({phase:1,lane:-1})
  Object.assign(g.player,g.target);tick(g)
  assert.ok(tick(g).some(e=>e.type==='notice'&&e.text==='Crossbows in the yard.'))
  const e={x:-3120,y:yAt(g,-3120)-160}
  assert.ok(g.crossbowCover(e,-3120,yAt(g,-3120)+160).covered)
  assert.ok(!g.crossbowCover(e,-3050,yAt(g,-3050)-170).covered)
})
test('the loaded counterweight requires an actual sword hit; reload retains gate and cleared lane',()=>{
  const g=init({phase:4,lane:1})
  const p=g.target
  assert.equal(g.prompt(),null)
  for(let i=0;i<120;i++)tick(g,{f:true})
  assert.equal(g.textile.phase,4)
  at(g,p.x-120,p.offset)
  tick(g,{attack:true,aimX:p.x,aimY:p.y})
  assert.equal(g.textile.phase,4)
  const ready=init({phase:4,lane:1})
  Object.assign(ready.player,p);tick(ready,{attack:true,aimX:p.x+1,aimY:p.y})
  assert.equal(ready.textile.phase,5)
  const payload=decodeBackup(encodeBackup({campaign:ready.checkpointState()}))
  const after=new CampaignGame(payload.campaign)
  assert.deepEqual(after.textile,{phase:5,lane:1,dyeLane:0})
  assert.equal(after.enemies.length,0)
  assert.ok(after.canStand(TEXTILE_GATES[0].x,yAt(after,TEXTILE_GATES[0].x)-150,5))
  assert.deepEqual(readTextile({phase:12,lane:1}),{phase:9,lane:1,dyeLane:0})
  assert.equal(readCampaignSave({chapter:10,layout:2,beat:8,textile:{phase:4,lane:1}}).textile,undefined)
  assert.equal(init({},3).beat.kind,'reach')
  assert.equal(init({},8).beat.kind,'cistern')
  assert.ok(init({},8).items.has('cloth'))
})
test('all four genuine combinations of the loom and dye-bank walks reach the end using engine inputs',()=>{
  for(const a of [-1,1])for(const b of [-1,1]){
    const [row]=runCampaign({chapter:10,layout:2,beat:0},{textileSides:[a,b],stopAfterChapter:10})
    assert.equal(row.chapter,10)
    assert.deepEqual(row.textileSides,[a,b])
    assert.equal(row.deaths,0,JSON.stringify({a,b,row}))
    assert.ok(row.seconds>36)
  }
})
