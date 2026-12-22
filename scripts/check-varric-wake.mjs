import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const url=new URL('../dist/Ashen-Crown.html',import.meta.url).href
const errors=[]
const initial={woods:true,woodsStage:'awakened',x:910,y:0}
const iso=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.55)
const middle=(a,b)=>({x:(a[0]+b[0])/2,y:(a[1]+b[1])/2})
const hp=p=>p.locator('#boss').getAttribute('aria-valuenow').then(Number)
const meter=(p,k)=>p.locator('#'+k+' span').textContent().then(s=>Number(s.split('/')[0].trim()))
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
const frame=p=>p.evaluate(()=>window.oathPaint)
const shots=process.env.ASHEN_VARRIC_SHOTS

async function open(seed,mobile=false){
  const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:800},offline:true,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'})
  p.setDefaultTimeout(120000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(save=>{
    localStorage.setItem('ashen-v1',JSON.stringify(save))
    const proto=CanvasRenderingContext2D.prototype
    const ellipse=proto.ellipse,begin=proto.beginPath,move=proto.moveTo,line=proto.lineTo,fill=proto.fill,stroke=proto.stroke
    const current=()=>{
      const now=performance.now()
      if(window.oathPaint?.now!==now)window.oathPaint={now,actors:[],tell:null,front:null}
      return window.oathPaint
    }
    proto.ellipse=function(x,y,rx,ry,...args){
      if(this.canvas.isConnected&&rx===23&&ry===8)current().actors.push({x,y})
      return ellipse.call(this,x,y,rx,ry,...args)
    }
    proto.beginPath=function(...a){this.__oathPoints=[];return begin.apply(this,a)}
    proto.moveTo=function(x,y){this.__oathPoints?.push([x,y]);return move.call(this,x,y)}
    proto.lineTo=function(x,y){this.__oathPoints?.push([x,y]);return line.call(this,x,y)}
    proto.fill=function(...a){
      if(this.canvas.isConnected&&this.__oathPoints?.length===4&&
         (this.fillStyle==='#a62c3fbb'||String(this.fillStyle).startsWith('rgba(166, 44, 63,'))&&
         // Only the full windup polygon has the original opacity.
         !String(this.fillStyle).includes('0.333')){
        const [a,b,c,d]=this.__oathPoints
        current().tell={points:[a,b,c,d]}
      }
      return fill.apply(this,a)
    }
    proto.stroke=function(...a){
      if(this.canvas.isConnected&&this.strokeStyle==='#ffe7b1'&&this.__oathPoints?.length===2)
        current().front={points:this.__oathPoints.slice()}
      return stroke.apply(this,a)
    }
  },seed)
  await p.goto(url)
  await p.waitForSelector('#hud')
  return p
}

async function controls(p,mobile){
  const cdp=mobile?await p.context().newCDPSession(p):null
  const pt=(b,id)=>({id,x:b.x+b.width/2,y:b.y+b.height/2})
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const box=name=>p.getByRole('button',{name}).boundingBox()
  async function press(name,key,ms=34){
    if(!mobile){
      await p.keyboard.down(key);await p.clock.runFor(ms);await p.keyboard.up(key)
    }else{
      const b=await box(name)
      assert.ok(b,name)
      await touch('touchStart',[pt(b,1)]);await p.clock.runFor(ms);await touch('touchEnd',[])
    }
  }
  async function walk(dx,dy,ms,attack=false,guard=false){
    if(!mobile){
      const keys=[...(Math.abs(dx)>0.15?[dx>0?'d':'a']:[]),...(Math.abs(dy)>0.15?[dy>0?'s':'w']:[]),...(attack?['j']:[]),...(guard?['k']:[])]
      for(const k of keys)await p.keyboard.down(k)
      await p.clock.runFor(ms)
      for(const k of keys)await p.keyboard.up(k)
    }else{
      const b=await p.locator('#joystick').boundingBox(),center=pt(b,1)
      const len=Math.hypot(dx,dy),points=[]
      if(len>0.05)points.push(center)
      if(attack)points.push(pt(await box('Sword combo'),2))
      if(guard)points.push(pt(await box('Guard / parry'),3))
      if(!points.length){await p.clock.runFor(ms);return}
      await touch('touchStart',points)
      if(len>0.05)await touch('touchMove',points.map(v=>v.id===1?{...v,x:v.x+dx/len*b.width*.38,y:v.y+dy/len*b.height*.38}:v))
      await p.clock.runFor(ms)
      await touch('touchEnd',[])
    }
  }
  return {press,walk}
}
async function challenge(p,mobile){
  assert.match(await p.locator('#interact').textContent(),/Face Varric/)
  if(mobile)await p.locator('#interact').tap()
  else await p.keyboard.press('f')
  for(let i=0;i<8;i++){
    if(mobile)await p.locator('#next').tap()
    else await p.locator('#next').click()
  }
  await p.locator('#boss').waitFor({state:'visible'})
  assert.equal(await hp(p),32)
  await p.clock.install()
  await p.clock.pauseAt(await p.evaluate(()=>Date.now()+5000))
  return controls(p,mobile)
}
async function shot(p,name){
  if(shots)await p.screenshot({path:shots+'-'+name+'.png',timeout:120000})
}
function decoded(f){
  if(!f?.tell||f.front)return null
  const [a,b,c,d]=f.tell.points
  const start=middle(a,d),end=middle(b,c)
  const width=Math.hypot(a[0]-d[0],(a[1]-d[1])*1.55)/2
  return {start,end,width,boss:f.actors[1],player:f.actors[0]}
}
function projection(p,l){
  const dx=l.end.x-l.start.x,dy=(l.end.y-l.start.y)*1.55,len=Math.hypot(dx,dy)
  const px=p.x-l.start.x,py=(p.y-l.start.y)*1.55
  return {along:(px*dx+py*dy)/len,side:(dx*py-dy*px)/len,len}
}
async function stance(p,c){
  await c.press('Storm Dominion','r')
  await c.press('Chain Lightning','e')
  await c.press('Thunder Cleave','q')
  for(let i=0;i<140;i++){
    const f=await frame(p),current=decoded(f)
    if(current&&await hp(p)<=16&&await hp(p)>0)return current
    assert.ok(await p.locator('#boss').isVisible(),'duel stopped before second stance')
    if(await hp(p)<=16){await c.walk(0,0,34,false,false);continue}
    const [hero,boss]=f.actors
    const dx=boss.x-hero.x,dy=boss.y-hero.y,dist=Math.hypot(dx,dy)
    await c.walk(dist>48?dx/dist:0,dist>48?dy/dist:0,110,true,true)
  }
  throw Error('No visible oath tell '+JSON.stringify({hp:await hp(p),frame:await frame(p)}))
}
async function front(p,l){
  for(let i=0;i<65;i++){
    const f=await frame(p)
    if(f.front){
      const [a,b]=f.front.points
      const at=middle(a,b)
      const width=Math.hypot(a[0]-b[0],(a[1]-b[1])*1.55)/2
      return {at,width,boss:f.actors[1]}
    }
    await p.clock.runFor(17)
  }
  throw Error('No moving front '+JSON.stringify(await frame(p)))
}
async function finishFight(p,c){
  for(let i=0;i<180;i++){
    if((await state(p)).woodsStage==='fallen')return
    const f=await frame(p),[hero,boss]=f.actors
    if(!boss){await p.clock.runFor(50);continue}
    const dx=boss.x-hero.x,dy=boss.y-hero.y,dist=Math.hypot(dx,dy)
    if(i%6===0)await c.press('Chain Lightning','e')
    if(i%8===0)await c.press('Thunder Cleave','q')
    if(i%17===0)await c.press('Storm Dominion','r')
    await c.walk(dist>40?dx/dist:0,dist>40?dy/dist:0,135,true,true)
  }
  throw Error('Duel not cleared '+JSON.stringify({hp:await hp(p),state:await state(p)}))
}
try{
  let p=await open(initial),c=await challenge(p,false)
  const tell=await stance(p,c)
  assert.ok(Math.abs(tell.width-24)<0.1,'paint width matches the actual hitbox')
  await shot(p,'tell')
  // Wait for launch, then press Guard at the advancing front, not during
  // the earlier windup. The teacher stays planted while the cut moves.
  const first=await front(p,tell)
  assert.ok(iso(first.boss,tell.boss)<0.5)
  assert.ok(Math.abs(first.width-24)<0.1)
  const health=await meter(p,'hp'),mana=await meter(p,'mana')
  await p.keyboard.down('k')
  let moved=null
  for(let i=0;i<25;i++){
    await p.clock.runFor(17)
    const f=await frame(p)
    if(f.front&&iso(middle(...f.front.points),first.at)>8)moved=middle(...f.front.points)
    if(!f.front)break
  }
  await p.keyboard.up('k')
  assert.ok(moved,'wake must visibly move before the contact')
  assert.equal(await meter(p,'hp'),health,'late parry avoids the hit')
  assert.ok(await meter(p,'mana')>=Math.min(100,mana+8),'late parry actually restored mana')
  assert.match(await p.locator('#mission span').textContent(),/Strike while Varric recovers/)
  const stopped=(await frame(p)).actors[1]
  await p.clock.runFor(400)
  assert.ok(iso(stopped,(await frame(p)).actors[1])<0.5,'parry opens a stationary recovery')
  await shot(p,'parry')
  const retry=await state(p)
  assert.equal(retry.woodsStage,'awakened')
  assert.ok(retry.encounter)
  await p.close()
  p=await open(retry);c=await challenge(p,false)
  await finishFight(p,c)
  const fallen=await state(p)
  assert.equal(fallen.woodsStage,'fallen')
  assert.ok(fallen.varric)
  await p.close()
  p=await open(fallen)
  assert.equal(await p.locator('#boss').isVisible(),false)
  assert.match(await p.locator('#interact').textContent(),/Walk up to Varric|Raise your guard/)
  await p.close()

  p=await open(initial,true);c=await challenge(p,true)
  const mobileTell=await stance(p,c)
  assert.ok(Math.abs(mobileTell.width-24)<0.1)
  await shot(p,'mobile-tell')
  // Actual joystick step sideways, without Guard: the visible width is a
  // promise about the damage area. Leave it, then watch the wave travel.
  const healthBefore=await meter(p,'hp')
  const dx=mobileTell.end.x-mobileTell.start.x,dy=(mobileTell.end.y-mobileTell.start.y)*1.55
  const len=Math.hypot(dx,dy),side=projection(mobileTell.player,mobileTell).side<0?-1:1
  await c.walk(-dy/len*side,dx/len/1.55*side,260)
  assert.ok(Math.abs(projection((await frame(p)).actors[0],mobileTell).side)>24,'touch moved out of lane')
  const a=await front(p,mobileTell)
  await p.clock.runFor(85)
  const f=await frame(p)
  assert.ok(f.front,'moving front still visible')
  const b=middle(...f.front.points)
  assert.ok(iso(a.at,b)>10)
  assert.ok(iso(a.boss,f.actors[1])<0.5,'Varric remains planted')
  assert.ok(Math.abs(Math.hypot(f.front.points[0][0]-f.front.points[1][0],(f.front.points[0][1]-f.front.points[1][1])*1.55)/2-24)<0.1)
  await shot(p,'mobile-wave')
  await p.clock.runFor(450)
  assert.equal(await meter(p,'hp'),healthBefore,'moving out of marked width avoids damage without Guard')
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Varric wake: exact painted width, stationary mentor, moving front, actual late parry, clean retry, victory restore and unguarded touch dodge passed.')
}finally{await browser.close()}
