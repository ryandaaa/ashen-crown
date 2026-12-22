import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {CATHEDRAL_CAMPAIGN} from '../src/beaconCathedral.js'
import {NAVE_END,NAVE_PIVOT,NAVE_POSTERN,NAVE_PIVOT_PHASE,navePoint,naveGrip,readNave} from '../src/naveScreen.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const seed={campaign:{chapter:6,layout:2,beat:0}}
const yAt=x=>pathY(CATHEDRAL_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?NAVE_END:s.nave?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_NAVE_SHOTS,name)
const target=s=>navePoint(readNave(s.nave),false,yAt)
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
  throw Error('Nave walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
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


const turn=async p=>(await state(p)).nave?.turn||0
async function grip(p,game,mobile=false,touch=null){
  const goal=naveGrip(await turn(p),yAt)
  if(touch)await touch(goal,async()=>await prompt(p).isVisible())
  else await walk(p,goal,game,async()=>await prompt(p).isVisible(),7)
  assert.ok(await prompt(p).isVisible())
  if(mobile)await prompt(p).tap()
  else await p.keyboard.press('f')
  await p.clock.runFor(100)
  // A keyboard key press is followed by an explicit guard hold; mobile
  // grip is followed immediately by real joystick and guard contact.
}
async function turnTo(p,goal,reverse=false){
  for(let i=0;i<600;i++){
    if(await phase(p)>3)return
    const t=await turn(p)
    if(reverse?t<=goal:t>=goal)return
    const g=naveGrip(Math.min(1,Math.max(0,t+(reverse?-.16:.16))),yAt)
    await move(p,g)
    if(await prompt(p).isVisible()){
      await p.keyboard.press('f');await p.clock.runFor(100)
    }
    if(i%100===0)console.log('  screen',i,t)
  }
  throw Error('Hinge did not reach stop '+JSON.stringify({goal,state:await state(p),frame:await frame(p)}))
}
async function dashBlocked(p,x,o,game){
  await walk(p,{x:x-40,y:yAt(x-40)+o},game,async()=>false,9)
  await p.keyboard.up('k');await p.keyboard.down('d')
  await p.clock.runFor(150);await p.keyboard.press('Space')
  await p.clock.runFor(420);await p.keyboard.up('d');await guard(p)
  assert.ok((await frame(p)).player.x<x,'closed screen admitted Flash Step')
}
try{
  let p=await openCampaign(browser,seed,errors)
  await guard(p)
  let partial,opened,laySave
  for(let n=0;n<NAVE_END;n++){
    const s=await state(p),game=new CampaignGame(s),goal=target(s)
    assert.equal(await phase(p),n)
    console.log('Nave phase '+n+' '+goal.name)
    const done=async()=>await phase(p)>n
    if(n===3){
      await dashBlocked(p,NAVE_PIVOT.x,0,game)
      await shot(p,'screen-shut')
      await grip(p,game)
      await p.clock.runFor(1000)
      assert.equal(await turn(p),0,'standing still moved screen')
      await turnTo(p,.25)
      await shot(p,'screen-turn')
      await p.keyboard.up('k');await p.keyboard.down('a');await p.clock.runFor(60);await p.keyboard.up('a')
      partial=await save(p)
      assert.ok(partial.campaign.nave.turn>=.25&&partial.campaign.nave.turn<1)
      await p.close();p=await openCampaign(browser,partial,errors)
      await guard(p)
      await grip(p,new CampaignGame(await state(p)))
      await turnTo(p,1)
      assert.equal(await phase(p),4);opened=await save(p)
      await shot(p,'screen-open')
      await p.close();p=await openCampaign(browser,opened,errors)
      await guard(p);assert.equal(await phase(p),4)
    }else if(goal.action==='fight'){
      await walk(p,goal,game,done,90)
      await shot(p,'fight-'+n)
      await fight(p,goal,game,n)
    }else if(goal.action==='walk'){
      if(n===7){
        await dashBlocked(p,NAVE_POSTERN.x-NAVE_POSTERN.half,0,game)
        await shot(p,'main-grille-shut')
        await walk(p,{x:NAVE_POSTERN.x-42,y:yAt(NAVE_POSTERN.x-42)+NAVE_POSTERN.side},game)
        laySave=await save(p)
      }
      await walk(p,goal,game,done,5)
      assert.ok(await done(),JSON.stringify({n,frame:await frame(p)}))
    }else{
      await walk(p,goal,game,async()=>await prompt(p).isVisible(),7)
      await p.keyboard.press('f');await p.clock.runFor(130)
      assert.equal(await phase(p),n+1)
      await shot(p,'main-grille-unbarred')
    }
  }
  assert.equal((await state(p)).beat,1);await p.close()
  p=await openCampaign(browser,partial,errors,true)
  let touch=await touchControls(p)
  await grip(p,new CampaignGame(await state(p)),true,touch)
  const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
  const gb=await p.getByRole('button',{name:'Guard / parry'}).boundingBox()
  const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const gp={id:1,x:gb.x+gb.width/2,y:gb.y+gb.height/2}
  const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await send('touchStart',[gp,center])
  await p.clock.runFor(100)
  for(let i=0;i<400&&await phase(p)===3;i++){
    const from=(await frame(p)).player,to=naveGrip(Math.min(1,await turn(p)+.16),yAt)
    const dx=to.x-from.x,dy=to.y-from.y,len=Math.max(1,Math.hypot(dx,dy))
    await send('touchMove',[gp,{...center,x:center.x+dx/len*stick.width*.30,y:center.y+dy/len*stick.width*.30}])
    await p.clock.runFor(55)
  }
  await send('touchEnd',[])
  assert.equal(await phase(p),4,'touch must turn and latch the actual leaf')
  await shot(p,'touch-hinge')
  touch=await touchControls(p)
  await touch(target(await state(p)),async()=>await phase(p)===5)
  await shot(p,'touch-screen')
  await p.close()
  p=await openCampaign(browser,laySave,errors,true)
  touch=await touchControls(p)
  await touch(target(await state(p)),async()=>await phase(p)===8)
  await shot(p,'touch-lay-passage')
  assert.deepEqual(errors,[])
  console.log('Outer nave: three real battles, swing by Guarded movement, exact partial and latched saves, closed collision, lay passage, inside latch, keyboard and touch passed')
}finally{await browser.close()}
