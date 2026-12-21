import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { pathY } from '../src/campaign.js'
import { COUNTING_CAMPAIGN } from '../src/campaignSecondAct.js'
import { STAIR_FIGHT, STAIR_PAN, STAIR_WEIGHTS, STAIR_GATE, STAIR_EXIT, stairPoint } from '../src/stairBalance.js'
import { openCampaign, frame, save, iso, guard, drive, combat, touchControls, screenshot } from './observe-campaign.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const errors = []
const point = (p) => stairPoint(p, x => pathY(COUNTING_CAMPAIGN.path,x))
const interact=p=>p.locator('#interact')
const state=async p=>(await save(p)).campaign.stair
const shot=(p,name)=>screenshot(p,process.env.ASHEN_STAIR_SHOTS,name)
async function use(p,walk,fixture,label){
  await walk(point(fixture),async()=>await interact(p).isVisible()&&(await interact(p).textContent()).includes(label))
  if(await p.evaluate(()=>navigator.maxTouchPoints>0))await interact(p).tap()
  else await p.keyboard.press('f')
  await p.clock.runFor(100)
}
try{
  let p=await openCampaign(browser,{campaign:{chapter:7,layout:2,beat:3}},errors)
  await guard(p)
  await combat(p,point(STAIR_FIGHT),async()=>(await state(p))?.phase===1)
  const empty=await save(p)
  await shot(p,'landing')
  const walk=(goal,end)=>drive(p,goal,end)
  const block=point({...STAIR_GATE,x:STAIR_GATE.x-32})
  await walk(block,async()=>iso((await frame(p)).player,block)<10)
  await p.keyboard.up('k')
  await p.keyboard.down('d')
  await p.clock.runFor(240)
  await p.keyboard.press('Space')
  await p.clock.runFor(400)
  await p.keyboard.up('d')
  assert.ok((await frame(p)).player.x<STAIR_GATE.x)
  await guard(p)
  for(const i of [0,2]){
    await use(p,walk,STAIR_WEIGHTS[i],'Take the '+STAIR_WEIGHTS[i].load+'-mark')
    assert.equal((await state(p)).carry,i)
    await use(p,walk,STAIR_PAN,'Set weight')
  }
  assert.deepEqual(await state(p),{phase:1,mask:5,carry:-1})
  await shot(p,'overweight')
  const overloaded=await save(p)
  await p.close()
  p=await openCampaign(browser,overloaded,errors)
  assert.deepEqual(await state(p),{phase:1,mask:5,carry:-1})
  await guard(p)
  await use(p,walk,STAIR_PAN,'Lift the top')
  await use(p,walk,STAIR_WEIGHTS[2],'Return the weight')
  await use(p,walk,STAIR_WEIGHTS[1],'Take the 3-mark')
  await shot(p,'carry')
  await use(p,walk,STAIR_PAN,'Set weight')
  assert.deepEqual(await state(p),{phase:2,mask:3,carry:-1})
  await shot(p,'balanced')
  const opened=await save(p)
  await p.close()

  p=await openCampaign(browser,opened,errors)
  await guard(p)
  const align=point({...STAIR_GATE,x:STAIR_GATE.x-28})
  await walk(align,async()=>iso((await frame(p)).player,align)<10)
  await walk(point(STAIR_EXIT),async()=>(await save(p)).campaign.beat===4)
  await p.close()

  p=await openCampaign(browser,empty,errors,true)
  const touch=await touchControls(p)
  for(const i of [1,0]){
    await use(p,touch,STAIR_WEIGHTS[i],'Take the '+STAIR_WEIGHTS[i].load+'-mark')
    await use(p,touch,STAIR_PAN,'Set weight')
  }
  assert.equal((await state(p)).phase,2)
  await touch(align,async()=>iso((await frame(p)).player,align)<11)
  await touch(point(STAIR_EXIT),async()=>(await save(p)).campaign.beat===4)
  await shot(p,'touch-exit')
  assert.deepEqual(errors,[])
  console.log('Counting House: landing, solid shutter, overload/recovery, exact save restores, desktop and touch exit passed')
}finally{
  await browser.close()
}
