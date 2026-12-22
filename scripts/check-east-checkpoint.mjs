import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {GANGPLANK_WINCH, SHIP_DECK, CHAIN_SITES, ironholdBlocked} from '../src/ironhold.js'
import {QUAY_CRANK,QUAY_APPROACH} from '../src/quayStore.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,drive,move,iso,touchControls,screenshot} from './observe-campaign.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const seed=(p,tasks)=>({area:'ironhold',ironholdStage:'chains',woodsStage:'complete',chainsCut:['warehouse','crane'],x:p.x,y:p.y,ironholdTasks:tasks})
const state=async p=>(await save(p)).ironholdTasks
const prompt=p=>p.locator('#interact')
try{
  let p=await openCampaign(browser,seed(GANGPLANK_WINCH,{eastPhase:1}),errors)
  await guard(p)
  await p.keyboard.down('f')
  await p.clock.runFor(4000)
  await p.keyboard.up('f')
  assert.ok(!(await state(p)).gangplankDown,'Stationary F must not open the plank without its handle')
  await p.close()

  // The cleared store's valid checkpoint: cross the central cargo lane with
  // ordinary keyboard movement and pick up the actual loose crank.
  p=await openCampaign(browser,seed(QUAY_APPROACH,{eastPhase:1,eastStoreCleared:true}),errors)
  await guard(p)
  const walk=async(goal,r=13)=>{
    for(let i=0;i<220;i++){
      const pos=(await frame(p)).player
      if(iso(pos,goal)<r)return
      const tasks=await state(p)
      const next=nextWaypoint(pos,goal,(x,y)=>[[0,0],[7,0],[-7,0],[0,7],[0,-7]].some(([dx,dy])=>ironholdBlocked(x+dx,y+dy,false,tasks)))
      await move(p,next)
    }
    throw Error('Walk stalled '+JSON.stringify({target:goal,pos:(await frame(p)).player}))
  }
  await walk({x:1790,y:-275})
  await walk({x:1772,y:-320},10)
  assert.match(await prompt(p).textContent(),/Take the windlass crank/)
  await screenshot(p,process.env.ASHEN_EAST_SHOTS,'crank-rack')
  await p.keyboard.press('f')
  await p.clock.runFor(120)
  assert.ok((await state(p)).eastCrankTaken)
  await screenshot(p,process.env.ASHEN_EAST_SHOTS,'crank-carried')
  const carried=await save(p)
  console.log('Desktop crank carried; restoring the produced checkpoint.')
  await p.close()
  p=await openCampaign(browser,carried,errors)
  await guard(p)
  assert.ok((await state(p)).eastCrankTaken)
  console.log('Crank save restored.')
  await walk({x:1790,y:-275})
  console.log('Loading rack exit reached.')
  await walk(QUAY_APPROACH)
  console.log('Loading court exited.')
  await walk({x:1550,y:20})
  console.log('Shore reached.')
  await walk({x:1550,y:310})
  console.log('Berth skirted.')
  await walk(GANGPLANK_WINCH,30)
  assert.match(await prompt(p).textContent(),/Fit the crank/)
  await p.keyboard.press('f')
  await p.clock.runFor(120)
  const actual=await save(p)
  console.log('Desktop plank released; restoring the produced checkpoint.')
  assert.equal(actual.ironholdTasks.gangplankDown,true)
  assert.equal(actual.ironholdTasks.eastPhase,1)
  await p.close()
  p=await openCampaign(browser,actual,errors)
  await guard(p)
  assert.equal((await state(p)).eastPhase,1)
  assert.ok((await state(p)).gangplankDown)
  await p.close()

  // The alternate east lane uses the same physical cargo footprints on touch.
  p=await openCampaign(browser,seed({x:1970,y:-140},{eastPhase:1,eastStoreCleared:true}),errors,true)
  const touch=await touchControls(p)
  const touchNear=async goal=>touch(goal,async()=>iso((await frame(p)).player,goal)<16)
  await touchNear({x:1970,y:-310})
  await touchNear({x:1810,y:-310})
  assert.match(await prompt(p).textContent(),/Take the windlass crank/)
  await prompt(p).tap()
  await p.clock.runFor(120)
  assert.ok((await state(p)).eastCrankTaken)
  await screenshot(p,process.env.ASHEN_EAST_SHOTS,'crank-touch')
  console.log('Touch alternate lane and crank pickup passed.')
  await p.close()

  // A quiet checkpoint after all guards are cleared must still require walking
  // onto the physical ship for the chain action.
  const stair=SHIP_DECK.stairs[0], chain=CHAIN_SITES.find(c=>c.id==='east')
  p=await openCampaign(browser,seed(stair,{eastPhase:3,gangplankDown:true}),errors)
  await guard(p)
  // The actor's on-screen shadow is elevated once aboard; use the real
  // diagonal staircase direction, then approach from its near edge.
  assert.doesNotMatch(await prompt(p).textContent(),/Cut the chain/)
  await p.keyboard.down('d')
  await p.keyboard.down('w')
  await p.clock.runFor(430)
  await p.keyboard.up('w')
  await p.keyboard.up('d')
  for(let i=0;i<35&&!(await prompt(p).isVisible());i++){
    await p.keyboard.down('d')
    await p.clock.runFor(45)
    await p.keyboard.up('d')
  }
  if(!(await prompt(p).isVisible())){
    const goal={x:chain.x,y:chain.y-26}
    await drive(p,goal,async()=>await prompt(p).isVisible())
  }
  assert.match(await prompt(p).textContent(),/Cut the chain/)
  await p.keyboard.press('f')
  await p.clock.runFor(150)
  assert.ok((await save(p)).chainsCut.includes('east'))
  if(process.env.ASHEN_EAST_SHOT)await p.screenshot({path:process.env.ASHEN_EAST_SHOT})
  assert.deepEqual(errors,[])
  console.log('East quay: two real loading court lanes, crank pickup, carried checkpoint, gangplank release, and deck chain passed on desktop and touch.')
}finally{await browser.close()}
