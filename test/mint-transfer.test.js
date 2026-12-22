import test from 'node:test'
import assert from 'node:assert/strict'
import {CampaignGame,readCampaignSave,pathY} from '../src/campaign.js'
import {encodeBackup,decodeBackup} from '../src/releaseSave.js'
import {MINT_CART,MINT_SWITCH,MINT_GATE,MINT_EXIT_GATE,MINT_BLOCKS,mintWidth,mintRailOffset,mintRear,mintSwitchFree,mintContact,mintParked,pushMintCart,readMint} from '../src/mintTransfer.js'
import {runCampaign} from '../scripts/campaign-runner.mjs'
const game=(mint={},beat=1)=>new CampaignGame({chapter:7,layout:2,beat,mint})
const tick=(g,input={})=>g.step(1/60,input)
const yAt=(g,x)=>pathY(g.data.path,x)
const at=(g,x,o)=>Object.assign(g.player,{x,y:yAt(g,x)+o})
test('the tally floor is widened locally and all desks, trolley and closed gates are physical blockers',()=>{
  const g=game()
  assert.equal(mintWidth(-3400),235)
  assert.equal(mintWidth(-143),106)
  for(const b of MINT_BLOCKS){
    const x=(b.x0+b.x1)/2,o=(b.o0+b.o1)/2
    assert.equal(g.canStand(x,yAt(g,x)+o,5),false)
  }
  const rail=game({phase:3})
  assert.equal(rail.canStand(MINT_CART.start,yAt(rail,MINT_CART.start),5),false)
  for(const side of [-1,1]){
    assert.ok(!rail.canStand(MINT_GATE.x,yAt(rail,MINT_GATE.x)+side*MINT_GATE.gap,5))
    const dock=game({phase:4,branch:side})
    assert.ok(dock.canStand(MINT_GATE.x,yAt(dock,MINT_GATE.x)+side*MINT_GATE.gap,5))
    assert.ok(!dock.canStand(MINT_GATE.x,yAt(dock,MINT_GATE.x)-side*MINT_GATE.gap,5))
    assert.ok(!dock.canStand(MINT_EXIT_GATE.x,yAt(dock,MINT_EXIT_GATE.x),5))
  }
  const exit=game({phase:9,branch:1})
  assert.ok(exit.canStand(MINT_EXIT_GATE.x,yAt(exit,MINT_EXIT_GATE.x),5))
})
test('gold trolley needs contact and walking, follows the reversible point, clips bow lines and cannot be pushed from the side',()=>{
  const g=game({phase:3})
  const start=g.mint.cartX
  at(g,MINT_SWITCH.x,MINT_SWITCH.offset)
  assert.match(g.prompt().name,/south rail/)
  g.act();assert.equal(g.mint.branch,1);assert.match(g.prompt().name,/north rail/)
  g.act();assert.equal(g.mint.branch,-1)
  assert.equal(pushMintCart(g.mint,g.player,{x:1},.1,x=>yAt(g,x)),false)
  Object.assign(g.player,mintRear(g.mint,x=>yAt(g,x)))
  for(let i=0;i<90;i++)tick(g,{})
  assert.equal(g.mint.cartX,start)
  const shot={x:start+140,y:yAt(g,start+140)}
  assert.ok(g.crossbowCover(shot,start-140,yAt(g,start-140)).covered)
  // Push only under actual contact. The point is locked once a wheel
  // reaches the fork; reversing from the other bumper unlocks it.
  for(let i=0;i<200&&g.mint.cartX<MINT_CART.fork+50;i++){
    Object.assign(g.player,mintRear(g.mint,x=>yAt(g,x)))
    tick(g,{x:1})
  }
  assert.ok(!mintSwitchFree(g.mint))
  assert.ok(mintRailOffset(g.mint.cartX,-1)<0)
  for(let i=0;i<200&&g.mint.cartX>MINT_CART.fork-60;i++){
    Object.assign(g.player,mintRear(g.mint,x=>yAt(g,x),-1))
    tick(g,{x:-1})
  }
  assert.ok(mintSwitchFree(g.mint))
  at(g,MINT_SWITCH.x,MINT_SWITCH.offset)
  assert.match(g.prompt().name,/south rail/)
  g.act();assert.equal(g.mint.branch,1)
  assert.equal(mintRailOffset(g.mint.cartX,1),0)
})
test('cart position, selected branch and cleared rail guards survive a real checkpoint and old saves skip the new floor',()=>{
  const g=game({phase:3,branch:1,cartX:-2440,cleared:true})
  const p=decodeBackup(encodeBackup({campaign:g.checkpointState()}))
  const r=new CampaignGame(p.campaign)
  assert.deepEqual(r.mint,g.mint)
  assert.ok(r.canStand(r.player.x,r.player.y,5))
  assert.ok(mintContact(r.mint,r.player,x=>yAt(r,x),1))
  assert.equal(r.enemies.length,0)
  for(let i=0;i<400&&r.mint.phase===3;i++){
    Object.assign(r.player,mintRear(r.mint,x=>yAt(r,x)))
    tick(r,{x:1})
  }
  assert.equal(r.mint.phase,4);assert.ok(mintParked(r.mint))
  assert.equal(r.mint.branch,1);assert.equal(r.enemies.length,0)
  assert.ok(!r.canStand(MINT_GATE.x,yAt(r,MINT_GATE.x)-MINT_GATE.gap,5))
  assert.ok(r.canStand(MINT_GATE.x,yAt(r,MINT_GATE.x)+MINT_GATE.gap,5))
  const finished=game({phase:9,branch:1})
  Object.assign(finished.player,finished.target);tick(finished)
  assert.equal(finished.index,2)
  assert.equal(new CampaignGame(finished.checkpointState()).mintState.branch,1)
  assert.equal(game({},3).beat.kind,'stair-balance')
  assert.ok(game({},3).items.has('ledger'))
  assert.equal(readCampaignSave({chapter:7,layout:2,beat:3,mint:{phase:3,branch:1}}).mint,undefined)
  assert.equal(readMint({phase:3,cartX:9999}).cartX,MINT_CART.end)
})
test('all cart gates and authored encounter locations remain reachable from valid checkpoints',()=>{
  for(const branch of [-1,1])for(let phase=0;phase<10;phase++){
    const g=game({phase,branch})
    const t=g.target
    assert.ok(g.canStand(t.x,t.y,5),JSON.stringify({phase,branch,t}))
    assert.ok(g.canStand(g.player.x,g.player.y,5),JSON.stringify({phase,branch,p:g.player}))
    if(t.action==='fight'){
      Object.assign(g.player,t);tick(g)
      assert.equal(g.enemies.length,t.squad.length)
      assert.ok(g.enemies.every(e=>g.canStand(e.x,e.y,6)))
    }
  }
})
test('both genuine transfer rails complete the counting house with engine input and preserve the parked branch',()=>{
  for(const mintBranch of [-1,1]){
    const [row]=runCampaign({chapter:7,layout:2,beat:0},{mintBranch,stopAfterChapter:7})
    assert.equal(row.mintBranch,mintBranch)
    assert.equal(row.deaths,0,JSON.stringify(row))
    assert.ok(row.seconds>36)
  }
})
