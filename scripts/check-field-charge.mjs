import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {pathY} from '../src/campaign.js'
import {FIELD_CAMPAIGN} from '../src/campaignSecondAct.js'
import {FIELD_STOPS,FIELD_BANKS,OPENING_CHARGES,fieldPoint} from '../src/fieldCharge.js'
import {openCampaign,frame,save,iso,guard,drive,combat,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const yAt=x=>pathY(FIELD_CAMPAIGN.path,x)
const point=n=>fieldPoint(FIELD_STOPS[n],yAt)
const phase=async p=>(await save(p)).campaign.field||0
const beat=async p=>(await save(p)).campaign.beat
const shot=(p,s)=>screenshot(p,process.env.ASHEN_FIELD_SHOTS,s)
const hp=async p=>Number.parseInt(await p.locator('#hp span').textContent(),10)
let crossing
try{
  let p=await openCampaign(browser,{campaign:{chapter:8,layout:2,beat:0,field:0}},errors)
  await guard(p)
  for(let n=0;n<FIELD_STOPS.length;n++){
    console.log('Field phase '+n+' '+point(n).name)
    if(n===1){
      const x=-1570,b=FIELD_BANKS[0],south={x,y:yAt(x)+105}
      await drive(p,south,async()=>iso((await frame(p)).player,south)<8)
      await p.keyboard.down('w')
      await p.clock.runFor(210)
      await p.keyboard.press('Space')
      await p.clock.runFor(500)
      await p.keyboard.up('w')
      assert.ok((await frame(p)).player.y>=yAt(x)+b.offset+b.half)
      assert.equal(await phase(p),1)
      await shot(p,'bank')
    }
    if(n===4){
      crossing=await save(p)
      const x=-1243,o=OPENING_CHARGES[1].offset,exposed={x,y:yAt(x)+o}
      await drive(p,exposed,async()=>iso((await frame(p)).player,exposed)<6)
      const before=await hp(p)
      await p.keyboard.up('k')
      let riderShot=false
      for(let j=0;j<160&&await hp(p)===before;j++){
        await p.clock.runFor(40)
        if(!riderShot&&(await frame(p)).riders.some(r=>Math.abs(r.x-x)<180)){
          await shot(p,'mounted-charge')
          riderShot=true
        }
      }
      assert.equal(await hp(p),before-14,'only the actual passing rider should hit')
      assert.equal(riderShot,true)
      await guard(p)
      assert.equal(await phase(p),4)
    }
    if(FIELD_STOPS[n].squad){
      await combat(p,point(n),async()=>await phase(p)===n+1)
      const actual=await save(p)
      await p.close()
      p=await openCampaign(browser,actual,errors)
      await guard(p)
    }else await drive(p,point(n),async()=>n===7?await beat(p)===1:await phase(p)===n+1)
  }
  assert.equal(await beat(p),1)
  await p.close()

  p=await openCampaign(browser,crossing,errors,true)
  const touch=await touchControls(p)
  await touch(point(4),async()=>await phase(p)===5)
  await shot(p,'touch-ditch')
  await p.close()

  p=await openCampaign(browser,{campaign:{chapter:8,layout:2,beat:12}},errors)
  await guard(p)
  const target=FIELD_CAMPAIGN.beats[12]
  await drive(p,target,async()=>await p.locator('#boss').isVisible())
  let mounted=false
  for(let j=0;j<160&&!mounted;j++){
    await p.clock.runFor(34)
    const f=await frame(p)
    mounted=f.riders.some(r=>Math.abs(r.x-f.player.x)<200)
  }
  assert.ok(mounted)
  await shot(p,'captain-charge')
  await combat(p,target,async()=>await beat(p)===13)
  assert.equal(await beat(p),13)
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Crimson Fields: solid banks, moving riders and damage, both real groups, exact saves, touch crossing and captain passed.')
}finally{await browser.close()}
