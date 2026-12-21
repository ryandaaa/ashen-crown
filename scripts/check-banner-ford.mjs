import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {pathY} from '../src/campaign.js'
import {FIELD_CAMPAIGN} from '../src/campaignSecondAct.js'
import {FORD_STOPS,FORD_CHANNELS,fordPoint} from '../src/bannerFord.js'
import {openCampaign,frame,save,iso,guard,drive,combat,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const yAt=x=>pathY(FIELD_CAMPAIGN.path,x)
const point=n=>fordPoint(FORD_STOPS[n],yAt)
const phase=async p=>(await save(p)).campaign.ford||0
const beat=async p=>(await save(p)).campaign.beat
const shot=(p,s)=>screenshot(p,process.env.ASHEN_BANNER_FORD_SHOTS,s)
const interact=p=>p.locator('#interact')
let ropeSeed
try{
  let p=await openCampaign(browser,{campaign:{chapter:8,layout:2,beat:11}},errors)
  await guard(p)
  for(let n=0;n<FORD_STOPS.length;n++){
    const goal=point(n)
    console.log('Banner ford phase '+n+' '+goal.name)
    if(n===1){
      // Open water above the marked shallow stones is physical.
      const c=FORD_CHANNELS[0],outside={x:c.left-34,y:yAt(c.left-34)+16}
      await drive(p,outside,async()=>iso((await frame(p)).player,outside)<7)
      await p.keyboard.down('d')
      await p.clock.runFor(260)
      await p.keyboard.press('Space')
      await p.clock.runFor(420)
      await p.keyboard.up('d')
      assert.ok((await frame(p)).player.x<c.left)
      assert.equal(await phase(p),1)
      const aligned={x:c.left-26,y:yAt(c.left-26)+c.offset}
      await drive(p,aligned,async()=>iso((await frame(p)).player,aligned)<7)
    }
    if(n===5){
      // Hadda is still on the opposite bank, even after Kael has crossed.
      await p.clock.runFor(600)
      assert.ok((await frame(p)).hadda.x<FORD_CHANNELS[1].left)
      await shot(p,'rope-carried')
    }
    if(goal.action==='use'){
      await drive(p,goal,async()=>await interact(p).isVisible())
      assert.match(await interact(p).textContent(),new RegExp(goal.name))
      await p.keyboard.press('f')
      await p.clock.runFor(100)
      assert.equal(await phase(p),n+1)
      const actual=await save(p)
      if(n===3)ropeSeed=actual
      await p.close()
      p=await openCampaign(browser,actual,errors)
      await guard(p)
      if(n===5)await shot(p,'rope-tied')
    }else if(goal.action==='shelter'){
      await combat(p,goal,async()=>await phase(p)===7)
      assert.ok((await frame(p)).hadda.x>FORD_CHANNELS[1].right)
      await shot(p,'hadda-far-bank')
    }else{
      await drive(p,goal,async()=>n===7?await beat(p)===12:await phase(p)===n+1)
      if(n===1)await shot(p,'first-shallows')
    }
  }
  assert.equal(await beat(p),12)
  await p.close()

  p=await openCampaign(browser,ropeSeed,errors,true)
  const touch=await touchControls(p)
  await touch(point(4),async()=>await phase(p)===5)
  await touch(point(5),async()=>await interact(p).isVisible())
  await interact(p).tap()
  await p.clock.runFor(100)
  assert.equal(await phase(p),6)
  await shot(p,'touch-far-post')
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Hadda ford: real collision, two currents, companion crossing, held and tied rope, exact restores and touch passed.')
}finally{await browser.close()}
