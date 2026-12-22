import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {GANGPLANK_WINCH, SHIP_DECK, CHAIN_SITES} from '../src/ironhold.js'
import {openCampaign,frame,save,guard,drive,iso,screenshot} from './observe-campaign.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const seed=(p,tasks)=>({area:'ironhold',ironholdStage:'chains',woodsStage:'complete',chainsCut:['warehouse','crane'],x:p.x,y:p.y,ironholdTasks:tasks})
const state=async p=>(await save(p)).ironholdTasks
const prompt=p=>p.locator('#interact')
try{
  let p=await openCampaign(browser,seed(GANGPLANK_WINCH,{eastPhase:1}),errors)
  await guard(p)
  assert.match(await prompt(p).textContent(),/lower the gangplank/)
  await p.keyboard.down('f')
  for(let i=0;i<40&&!(await state(p)).gangplankDown;i++)await p.clock.runFor(100)
  await p.keyboard.up('f')
  const actual=await save(p)
  assert.equal(actual.ironholdTasks.gangplankDown,true)
  assert.equal(actual.ironholdTasks.eastPhase,1)
  await p.close()
  p=await openCampaign(browser,actual,errors)
  await guard(p)
  assert.equal((await state(p)).eastPhase,1)
  assert.ok((await state(p)).gangplankDown)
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
  console.log('East quay: actual gangplank save restored shore clearance, then ship chain was cut from the deck.')
}finally{await browser.close()}
