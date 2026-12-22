import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CRANE_LINES,craneCleat} from '../src/craneHaul.js'
import {openCampaign,frame,save,iso,guard,drive,touchControls,screenshot} from './observe-campaign.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const seed=(w,tasks,chainsCut)=>({
  area:'ironhold',ironholdStage:'chains',woodsStage:'complete',chainsCut,
  x:w.x,y:w.y,ironholdTasks:tasks,
})
const state=async p=>(await save(p)).ironholdTasks
const prompt=p=>p.locator('#interact')
const mission=p=>p.locator('#mission span').textContent()
const shot=(p,name)=>screenshot(p,process.env.ASHEN_CRANE_SHOTS,name)
async function walkNear(p,walk,target,range=10){
  await walk(target,async()=>iso((await frame(p)).player,target)<range)
}
async function grip(p,mobile=false){
  assert.match(await prompt(p).textContent(),/Take the .* winch line/)
  if(mobile)await prompt(p).tap()
  else await p.keyboard.press('f')
  await p.clock.runFor(100)
  assert.match(await mission(p),/hold Guard/)
}
try{
  const [west,east]=CRANE_LINES
  let p=await openCampaign(browser,seed(west,{cranePhase:1},['warehouse','east']),errors)
  await guard(p)
  const walk=(goal,done)=>drive(p,goal,done)
  await p.keyboard.down('f')
  await p.clock.runFor(4500)
  await p.keyboard.up('f')
  assert.ok(!(await state(p)).craneWinches?.length)
  // A physical F press grabs the line; move outside the lane without Guard.
  if(!(await mission(p)).includes('hold Guard'))await grip(p)
  await p.keyboard.up('k')
  await p.keyboard.down('d')
  await p.clock.runFor(260)
  await p.keyboard.up('d')
  await guard(p)
  assert.doesNotMatch(await mission(p),/hold Guard/)
  await walkNear(p,walk,west)
  await grip(p)
  const half={x:west.x,y:(west.y+west.endY)/2}
  await walkNear(p,walk,half)
  await shot(p,'west-pulling')
  await walk(craneCleat(west),async()=>(await state(p)).craneWinches.includes(west.id))
  const actual=await save(p)
  assert.deepEqual(actual.ironholdTasks.craneWinches,[west.id])
  await shot(p,'west-tied')
  await p.close()
  p=await openCampaign(browser,actual,errors)
  await guard(p)
  assert.deepEqual((await state(p)).craneWinches,[west.id])
  await p.close()

  // Start a separate real checkpoint after the gantry defenders have been cleared.
  p=await openCampaign(browser,seed(east,{cranePhase:2,craneWinches:[west.id]},['warehouse']),errors,true)
  const touch=await touchControls(p)
  await grip(p,true)
  await touch(craneCleat(east),async()=>(await state(p)).craneWinches.includes(east.id))
  await shot(p,'east-touch-tied')
  const mobileSave=await save(p)
  assert.deepEqual(mobileSave.ironholdTasks.craneWinches,[west.id,east.id])
  await p.close()
  p=await openCampaign(browser,mobileSave,errors,true)
  assert.deepEqual((await state(p)).craneWinches,[west.id,east.id])
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Crane yard: no stationary winding, unguarded release, physical guarded haul, real checkpoint restore and touch cleat passed.')
}finally{
  await browser.close()
}
