import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {WEST_GATE_CAMPAIGN} from '../src/campaignFinalAct.js'
import {PUBLIC_END,PUBLIC_DRAIN,PUBLIC_POSTERN,publicPoint} from '../src/publicApproach.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const seed={campaign:{chapter:12,layout:2,beat:0}}
const yAt=x=>pathY(WEST_GATE_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?PUBLIC_END:s.approach||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_PUBLIC_SHOTS,name)
const target=s=>publicPoint(s.approach||0,yAt)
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
  throw Error('City walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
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

async function use(p,goal,game,n,mobile=false,touch=null){
  if(touch)await touch(goal,async()=>await prompt(p).isVisible()&&(await prompt(p).textContent()).includes(goal.name))
  else await walk(p,goal,game,async()=>await prompt(p).isVisible()&&(await prompt(p).textContent()).includes(goal.name),7)
  assert.ok(await prompt(p).isVisible())
  if(mobile)await prompt(p).tap()
  else await p.keyboard.press('f')
  await p.clock.runFor(130)
  assert.equal(await phase(p),n+1)
}
async function dashBlocked(p,edge,offset,game){
  await walk(p,{x:edge-37,y:yAt(edge-37)+offset},game,async()=>false,9)
  await p.keyboard.up('k');await p.keyboard.down('d')
  await p.clock.runFor(160);await p.keyboard.press('Space')
  await p.clock.runFor(420);await p.keyboard.up('d');await guard(p)
  assert.ok((await frame(p)).player.x<edge,'closed passage admitted dash')
}
try{
  let p=await openCampaign(browser,seed,errors)
  await guard(p)
  let carrySave,bridgeSave,posternSave
  for(let n=0;n<PUBLIC_END;n++){
    const s=await state(p),game=new CampaignGame(s),goal=target(s)
    assert.equal(await phase(p),n)
    console.log('Public approach '+n+' '+goal.name)
    const done=async()=>await phase(p)>n
    if(n===3){
      await dashBlocked(p,PUBLIC_DRAIN.left,PUBLIC_DRAIN.offset,game)
      await shot(p,'drain-closed')
    }
    if(n===8){
      await dashBlocked(p,PUBLIC_POSTERN.x-PUBLIC_POSTERN.half,PUBLIC_POSTERN.offset,game)
      await shot(p,'postern-shut')
    }
    if(goal.action==='fight'){
      await walk(p,goal,game,done,90)
      await shot(p,'court-'+n)
      await fight(p,goal,game,n)
    }else if(goal.action==='walk'){
      await walk(p,goal,game,done,5)
      assert.ok(await done(),JSON.stringify({n,frame:await frame(p)}))
    }else{
      await use(p,goal,game,n)
      if(n===3){
        carrySave=await save(p);await shot(p,'carrying-door')
        await p.close();p=await openCampaign(browser,carrySave,errors)
        await guard(p);assert.equal(await phase(p),4)
        await p.keyboard.press('f');await p.clock.runFor(100)
        assert.equal(await phase(p),4,'cannot fit the door away from the drain')
      }else if(n===4){
        bridgeSave=await save(p);await shot(p,'bridge-fitted')
        await p.close();p=await openCampaign(browser,bridgeSave,errors)
        await guard(p);assert.equal(await phase(p),5)
      }else if(n===8){
        posternSave=await save(p);await shot(p,'postern-open')
        await p.close();p=await openCampaign(browser,posternSave,errors)
        await guard(p);assert.equal(await phase(p),9)
      }
    }
  }
  assert.equal((await state(p)).beat,1)
  await p.close()
  p=await openCampaign(browser,carrySave,errors,true)
  const touch=await touchControls(p)
  let g=new CampaignGame(await state(p))
  await use(p,target(await state(p)),g,4,true,touch)
  await touch(target(await state(p)),async()=>await phase(p)===6)
  await shot(p,'touch-bridge')
  await p.close()
  p=await openCampaign(browser,posternSave,errors,true)
  const lower=await touchControls(p)
  await lower(target(await state(p)),async()=>await phase(p)===10)
  await shot(p,'touch-postern')
  assert.deepEqual(errors,[])
  console.log('City approach: physical drain, carried door, postern, three real battles, exact saved states, keyboard and touch passed')
}finally{await browser.close()}
