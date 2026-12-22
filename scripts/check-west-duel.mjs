import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { openCampaign, frame, save, guard, move, combat, screenshot } from './observe-campaign.mjs'
import { WEST_GATE_CAMPAIGN } from '../src/campaignFinalAct.js'
const beat=WEST_GATE_CAMPAIGN.beats.findIndex(b=>b.boss==='Aled Fenn')
const seed={campaign:{chapter:12,beat,layout:2}},errors=[]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const shots=process.env.ASHEN_DUEL_SHOTS
const readHP=p=>p.locator('#boss').getAttribute('aria-valuenow').then(Number)
const active=p=>p.locator('#boss').isVisible()
const lane=async p=>p.evaluate(()=>{
  const v=window.aledLane,f=window.fieldFrame
  return v&&f&&Math.abs(v.now-f.now)<22?v:null
})
async function observe(p){
  await p.evaluate(()=>{
    if(window.aledObserved)return
    window.aledObserved=true
    // Read only the rendered outline, not engine state. Four stroke points
    // define the current actually announced start and endpoint.
    const proto=CanvasRenderingContext2D.prototype
    const begin=proto.beginPath,move=proto.moveTo,line=proto.lineTo,stroke=proto.stroke
    proto.beginPath=function(...a){this.__duelPoints=[];return begin.apply(this,a)}
    proto.moveTo=function(x,y){this.__duelPoints?.push([x,y]);return move.call(this,x,y)}
    proto.lineTo=function(x,y){this.__duelPoints?.push([x,y]);return line.call(this,x,y)}
    proto.stroke=function(...a){
      if(this.canvas.isConnected&&this.strokeStyle==='#ffd49b'&&this.__duelPoints?.length===4){
        const [a,b,c,d]=this.__duelPoints
        window.aledLane={now:performance.now(),x:(a[0]+d[0])/2,y:(a[1]+d[1])/2,ex:(b[0]+c[0])/2,ey:(b[1]+c[1])/2,width:Math.hypot(a[0]-d[0],a[1]-d[1])/2}
      }
      return stroke.apply(this,a)
    }
  })
}
const point=(l)=>({x:l.x,y:l.y})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const goal=WEST_GATE_CAMPAIGN.beats[beat]
async function learnStance(p,targetHP=13){
  await observe(p)
  await guard(p)
  // Bring the actual boss into the fight; limit the player's damage so the
  // later stance is observed rather than playing through it in a single burst.
  for(let i=0;i<450;i++){
    const l=await lane(p)
    if(l&&(targetHP>6||l.width>33))return l
    const f=await frame(p),pos=f.player
    const near=f.shadows.filter(x=>distance(x,pos)>10).sort((a,b)=>distance(a,pos)-distance(b,pos))[0]
    if(await active(p)&&await readHP(p)<=targetHP){
      // Stop attacking while Aled's new tell develops.
      await p.clock.runFor(70)
      continue
    }
    const keys=i%6===0?['q']:i%9===0?['e']:i%17===0?['r']:[]
    await move(p,near&&distance(near,pos)>18?near:near?pos:goal,keys)
    if(near&&distance(near,pos)<50&&i%3===0){
      await p.keyboard.down('j');await p.clock.runFor(95);await p.keyboard.up('j')
    }
  }
  throw Error('Aled tell not reached '+JSON.stringify({frame:await frame(p),hp:await readHP(p),save:await save(p)}))
}
try{
  let p=await openCampaign(browser,seed,errors)
  const tell=await learnStance(p)
  console.log('Keyboard tell',tell)
  assert.ok(tell.width>=23&&tell.width<=35)
  assert.equal(await p.locator('#boss').getAttribute('aria-label'),'Aled Fenn')
  await screenshot(p,shots,'tell')
  const first=point(tell)
  let moved=null
  for(let i=0;i<100;i++){
    await p.clock.runFor(17)
    const l=await lane(p)
    if(l&&distance(first,l)>10){moved=l;break}
    if(!l&&i>60)break
  }
  // The lane shrinks from the original Aled position as the painted actor
  // physically travels. Guard is held, but no engine position is set.
  assert.ok(moved,'Aled did not physically travel: '+JSON.stringify({tell,frame:await frame(p),later:await lane(p)}))
  const f=await frame(p)
  assert.ok(f.shadows.some(s=>distance(s,moved)<5),'Moving lane did not follow rendered Aled')
  await screenshot(p,shots,'travel')
  console.log('Travelling blade',moved)
  const actual=await save(p)
  assert.equal(actual.campaign.beat,beat)
  await p.close()
  p=await openCampaign(browser,actual,errors)
  console.log('Restored actual encounter')
  assert.equal((await save(p)).campaign.beat,beat)
  await observe(p);await guard(p)
  assert.equal(await lane(p),null)
  const third=await learnStance(p,6)
  assert.ok(third.width>33)
  await screenshot(p,shots,'third-stance')
  console.log('Third stance',third)
  await combat(p,goal,async()=> (await save(p)).campaign.beat>beat)
  const cleared=await save(p)
  console.log('Duel cleared',cleared.campaign)
  assert.equal(cleared.campaign.beat,beat+1)
  await screenshot(p,shots,'after')
  await p.close()
  p=await openCampaign(browser,cleared,errors)
  assert.equal(await active(p),false)
  assert.match(await p.locator('#mission span').textContent(),/Lower your sword for Aled/)
  await p.close()

  // Mobile inputs are real CDP touch events including movement/guard/attacks.
  p=await openCampaign(browser,seed,errors,true)
  await observe(p)
  const cdp=await p.context().newCDPSession(p)
  const box=async name=>p.getByRole('button',{name}).boundingBox()
  const stick=await p.locator('#joystick').boundingBox(),gb=await box('Guard / parry')
  const ab=await box('Sword combo'),qb=await box('Thunder Cleave'),eb=await box('Chain Lightning')
  const center={id:1,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const touchPt=(b,id)=>({id,x:b.x+b.width/2,y:b.y+b.height/2})
  const g=touchPt(gb,2),a=touchPt(ab,3),q=touchPt(qb,4),e=touchPt(eb,5)
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  let mobTell=null
  await touch('touchStart',[center,g]);await p.clock.runFor(100)
  for(let i=0;i<500;i++){
    mobTell=await lane(p);if(mobTell)break
    const f=await frame(p),pos=f.player
    const near=f.shadows.filter(s=>distance(s,pos)>10).sort((a,b)=>distance(a,pos)-distance(b,pos))[0]
    const target=near||goal,dx=target.x-pos.x,dy=target.y-pos.y,len=Math.max(1,Math.hypot(dx,dy))
    if(await active(p)&&await readHP(p)<=13){
      await touch('touchMove',[center,g]);await p.clock.runFor(80);continue
    }
    const joystick={...center,x:center.x+(len>27?dx/len:0)*stick.width*.38,y:center.y+(len>27?dy/len:0)*stick.height*.38}
    await touch('touchMove',[joystick,g])
    if(near){
      await touch('touchStart',[joystick,g,a,...(i%7===0?[q]:i%11===0?[e]:[])])
      await p.clock.runFor(80)
      await touch('touchEnd',[joystick,g])
    }else await p.clock.runFor(80)
  }
  console.log('Mobile tell',mobTell)
  assert.ok(mobTell,'Mobile Aled tell not reached '+JSON.stringify({frame:await frame(p),hp:await readHP(p)}))
  await screenshot(p,shots,'mobile')
  // Real joystick steers sideways out of the locked lane while Guard held.
  const dx=mobTell.ex-mobTell.x,dy=mobTell.ey-mobTell.y,len=Math.hypot(dx,dy)
  const f0=await frame(p)
  const candidates=[1,-1].map(k=>({...center,x:center.x-k*dy/len*stick.width*.42,y:center.y+k*dx/len*stick.height*.42}))
  await touch('touchMove',[candidates[0],g]);await p.clock.runFor(340)
  const f1=await frame(p)
  if(distance(f0.player,f1.player)<14){await touch('touchMove',[candidates[1],g]);await p.clock.runFor(340)}
  await touch('touchEnd',[])
  assert.ok(distance(f0.player,(await frame(p)).player)>12,'Touch joystick did not move')
  await screenshot(p,shots,'mobile-step')
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Aled duel: real keyboard tell, body translation, actual checkpoint restart and completed duel; touch tell and joystick evasion passed.')
}finally{await browser.close()}
