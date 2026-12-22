import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {MENDER_CAMPAIGN} from '../src/campaignFinalAct.js'
import {TEXTILE_END,TEXTILE_GATES,textilePoint} from '../src/textileQuarter.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const seed={campaign:{chapter:10,layout:2,beat:2}}
const yAt=x=>pathY(MENDER_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>2?TEXTILE_END:s.textile?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_TEXTILE_SHOTS,name)
const target=(s,side)=>textilePoint(s.textile??{phase:0,lane:0,dyeLane:0},side,yAt)
async function move(p,goal,extra=[]){
  const pos=(await frame(p)).player,dx=goal.x-pos.x,dy=goal.y-pos.y
  const keys=[
    ...(Math.abs(dx)>3?[dx>0?'d':'a']:[]),
    ...(Math.abs(dy)>3?[dy>0?'s':'w']:[]),
    ...extra,
  ]
  for(const key of keys)await p.keyboard.down(key)
  // Long straight stretches use longer key holds; small gaps still use
  // short real control steps to avoid overshooting.
  const ms=Math.abs(dx)>3&&Math.abs(dy)>3
    ?Math.max(35,Math.min(160,Math.min(Math.abs(dx),Math.abs(dy))*5))
    :iso(pos,goal)>45?160:55
  await p.clock.runFor(ms)
  for(const key of keys)await p.keyboard.up(key)
}
function route(game,pos,goal){
  const next=nextWaypoint(pos,goal,(x,y)=>!game.canStand(x,y,5))
  if(iso(pos,next)>5||iso(pos,goal)<10)return next
  const candidates=Array.from({length:8},(_,i)=>({
    x:pos.x+Math.cos(i*Math.PI/4)*20,y:pos.y+Math.sin(i*Math.PI/4)*14,
  })).filter(q=>game.canStand(q.x,q.y,5))
  return candidates.sort((a,b)=>iso(a,goal)-iso(b,goal))[0]??next
}
async function walk(p,goal,game,done=async()=>false,r=14){
  let prev=null,still=0
  for(let i=0;i<480;i++){
    if(await done())return
    const pos=(await frame(p)).player
    if(iso(pos,goal)<r)return
    const next=route(game,pos,goal)
    if(prev&&iso(prev,pos)<1)still++;else still=0
    if(i%70===0&&i>0)console.log('  walk',i,JSON.stringify({pos,goal:{x:goal.x,y:goal.y},next:{x:next.x,y:next.y}}))
    if(still>25)throw Error('Stationary on route '+JSON.stringify({pos,goal,next,save:await save(p)}))
    prev=pos
    await move(p,next)
  }
  throw Error('Textile walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
}
async function aim(p,foe){
  const {camera:{e,top,w,h}}=await frame(p)
  await p.mouse.move(Math.max(1,Math.min(1279,((foe.x+e)*1280)/w)),Math.max(1,Math.min(799,((foe.y+top-22)*800)/h)))
}
async function fight(p,goal,game,n){
  for(let i=0;i<850&&await phase(p)===n;i++){
    const f=await frame(p),pos=f.player
    const foe=f.shadows.filter(s=>iso(s,pos)>13).sort((a,b)=>iso(a,pos)-iso(b,pos))[0]
    if(!foe){await move(p,route(game,pos,goal));continue}
    await aim(p,foe)
    await p.keyboard.down('j')
    await move(p,iso(pos,foe)>30?route(game,pos,foe):pos,[
      ...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[]),
    ])
    await p.keyboard.up('j')
  }
  assert.equal(await phase(p),n+1,JSON.stringify({n,frame:await frame(p),save:await save(p)}))
}
try{
  let p=await openCampaign(browser,seed,errors)
  await guard(p)
  let latchSave
  for(let n=0;n<TEXTILE_END;n++){
    const s=await state(p),game=new CampaignGame(s),side=n===9?1:-1,goal=target(s,side)
    assert.equal(await phase(p),n)
    console.log('Textile phase '+n+' '+goal.name)
    const done=async()=>await phase(p)>n
    if(goal.action==='fight'){
      await walk(p,goal,game,done,90)
      await shot(p,'fight-'+n)
      await fight(p,goal,game,n)
    }else if(goal.action==='walk'||goal.action==='choose'){
      await walk(p,goal,game,done,5)
      assert.ok(await done(),JSON.stringify({n,frame:await frame(p)}))
      if(goal.action==='choose'){
        const saved=await state(p)
        assert.equal(n===0?saved.textile.lane:saved.textile.dyeLane,side)
        await shot(p,'lane-'+n)
      }
    }else if(goal.action==='cut'){
      const gate=TEXTILE_GATES[0]
      await walk(p,{x:gate.x-42,y:yAt(gate.x-42)+gate.gap},game,async()=>false,10)
      await p.keyboard.down('d')
      await p.clock.runFor(200)
      await p.keyboard.press('Space')
      await p.clock.runFor(450)
      await p.keyboard.up('d')
      assert.ok((await frame(p)).player.x<gate.x-gate.half)
      assert.equal(await phase(p),n)
      await shot(p,'shutter-closed')
      await walk(p,goal,game,async()=>false,12)
      await p.keyboard.press('f');await p.clock.runFor(150)
      assert.equal(await phase(p),n)
      for(let i=0;i<20&&!await done();i++){
        await aim(p,goal)
        await p.keyboard.press('j')
        await p.clock.runFor(150)
      }
      assert.equal(await phase(p),n+1)
      await shot(p,'shutter-raised')
      const actual=await save(p)
      await p.close()
      p=await openCampaign(browser,actual,errors)
      await guard(p)
      assert.equal(await phase(p),n+1)
      assert.equal((await state(p)).textile.lane,-1)
    }else if(goal.action==='use'){
      latchSave=await save(p)
      await walk(p,goal,game,async()=>false,12)
      assert.match(await prompt(p).textContent(),/Lift the shutter bar/)
      await p.keyboard.press('f');await p.clock.runFor(120)
      assert.equal(await phase(p),n+1)
    }
  }
  assert.equal((await state(p)).beat,3)
  await shot(p,'exit-desktop');await p.close()

  // On touch take the other real loom lane. No save is changed after boot.
  p=await openCampaign(browser,seed,errors,true)
  let touch=await touchControls(p)
  const south=target(await state(p),1)
  await touch(south,async()=>await phase(p)===1)
  assert.equal((await state(p)).textile.lane,1)
  await shot(p,'south-touch');await p.close()

  // Play the far shutter from the exact desktop checkpoint, this time with
  // the joystick and interaction button only.
  p=await openCampaign(browser,latchSave,errors,true)
  touch=await touchControls(p)
  const latch=target(await state(p),1)
  await touch(latch,async()=>iso((await frame(p)).player,latch)<15)
  assert.match(await prompt(p).textContent(),/Lift the shutter bar/)
  await prompt(p).tap();await p.clock.runFor(120)
  assert.equal(await phase(p),13)
  const exit=target(await state(p),1)
  await touch(exit,async()=>await phase(p)===TEXTILE_END)
  await shot(p,'exit-touch')
  assert.equal((await state(p)).beat,3)
  assert.deepEqual(errors,[])
  console.log('Textile quarter: desktop authored encounters, both route choices, sword shutter, exact checkpoint reload and touch exit passed.')
}finally{await browser.close()}
