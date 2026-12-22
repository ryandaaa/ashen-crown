import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'

const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath})
const url=new URL('../dist/Ashen-Crown.html',import.meta.url).href
const errors=[]
async function open(seed,touch) {
  const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:800},offline:true,hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
  p.setDefaultTimeout(120000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(save=>{
    localStorage.setItem('ashen-v1',JSON.stringify(save))
    // Record the ordinary paint of the residents, never game objects.
    const ellipse=CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
      if(this.canvas.isConnected&&(rx===15&&ry===5||rx===23&&ry===8)){
        const now=performance.now(),f=(window.shelterFrame??={now,residents:[],actors:[]})
        if(f.now!==now){f.now=now;f.residents=[];f.actors=[]}
        if(rx===15)f.residents.push({x,y})
        else if(this.fillStyle)f.actors.push({x,y})
      }
      return ellipse.call(this,x,y,rx,ry,...args)
    }
    // Capture the notifications as they are actually set in the running UI.
    window.shelterNotices=[]
    addEventListener('DOMContentLoaded',()=>{
      const el=document.querySelector('#notice')
      new MutationObserver(()=>{if(el.textContent)window.shelterNotices.push(el.textContent)}).observe(el,{childList:true,characterData:true,subtree:true})
    })
  },seed)
  await p.goto(url)
  await p.waitForSelector('#hud')
  await p.clock.install()
  await p.clock.pauseAt(await p.evaluate(()=>Date.now()+5000))
  return p
}
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
const frame=p=>p.evaluate(()=>window.shelterFrame)
const seed={road:'bell',x:155,y:116}
async function controls(p,touch){
  if(!touch)return async(name,key)=>p.keyboard.press(key)
  const cdp=await p.context().newCDPSession(p)
  return async(name,key)=>{
    const box=await (name==='Ring the storm bell'?p.locator('#interact'):p.getByRole('button',{name})).boundingBox()
    assert.ok(box,name+' touch control visible')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]})
    await p.clock.runFor(36)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
}
async function verify(touch){
  let p=await open(seed,touch),press=await controls(p,touch)
  assert.match(await p.locator('#interact').textContent(), /Ring the storm bell/)
  await p.clock.runFor(32)
  assert.equal((await frame(p)).residents.length,2,'the villagers are already visible before the bell')
  await press('Ring the storm bell','f')
  await p.clock.runFor(500)
  const first=await frame(p)
  assert.equal(first.residents.length,2)
  assert.ok(first.residents.every(a=>a.x>-130))
  if(process.env.ASHEN_SHELTER_SCREENSHOT)await p.screenshot({path:process.env.ASHEN_SHELTER_SCREENSHOT+(touch?'-touch.png':'-desktop.png')})
  // The in-progress checkpoint must stay a clean retry, not a partial convoy.
  const retry=await state(p)
  assert.equal(retry.road,'bell')
  assert.ok(retry.encounter)
  await p.close()
  p=await open(retry,touch);press=await controls(p,touch)
  // The real encounter restores the bell checkpoint west of its trigger.
  if(!(await p.locator('#interact').isVisible())){
    if(touch){
      const cdp=await p.context().newCDPSession(p),b=await p.locator('#joystick').boundingBox()
      const x=b.x+b.width/2,y=b.y+b.height/2
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+b.width*.38,y}]})
      for(let i=0;i<15&&!(await p.locator('#interact').isVisible());i++)await p.clock.runFor(80)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else{
      await p.keyboard.down('d')
      for(let i=0;i<15&&!(await p.locator('#interact').isVisible());i++)await p.clock.runFor(80)
      await p.keyboard.up('d')
    }
  }
  assert.match(await p.locator('#interact').textContent(),/Ring the storm bell/)
  await press('Ring the storm bell','f')
  // Walk to the eastern half of the ward. From here Chain Lightning reaches
  // both real bridge pickets. Guard the gaps between skill casts rather than
  // wasting mana on an empty storm.
  const cdp=touch?await p.context().newCDPSession(p):null
  const stick=touch?await p.locator('#joystick').boundingBox():null
  const guardBox=touch?await p.getByRole('button',{name:'Guard / parry'}).boundingBox():null
  const guardPoint=touch?{id:1,x:guardBox.x+guardBox.width/2,y:guardBox.y+guardBox.height/2}:null
  async function guardedMove(target,ms){
    const pos=(await frame(p)).actors[0],dx=target.x-pos.x,dy=target.y-pos.y
    if(touch){
      const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2},d=Math.max(1,Math.hypot(dx,dy))
      const points=Math.hypot(dx,dy)>12?[guardPoint,center]:[guardPoint]
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
      if(points.length===2)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[guardPoint,{...center,x:center.x+dx/d*stick.width*.38,y:center.y+dy/d*stick.height*.38}]})
      await p.clock.runFor(ms)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else{
      const keys=[]
      if(Math.abs(dx)>10)keys.push(dx>0?'d':'a')
      if(Math.abs(dy)>10)keys.push(dy>0?'s':'w')
      await p.keyboard.down('k');await p.keyboard.down('j')
      for(const k of keys)await p.keyboard.down(k)
      await p.clock.runFor(ms)
      for(const k of keys)await p.keyboard.up(k)
      await p.keyboard.up('j');await p.keyboard.up('k')
    }
  }
  const center={x:218,y:93}
  await press('Chain Lightning','e')
  for(let i=0;i<15;i++){
    const a=(await frame(p)).actors[0]
    if(Math.hypot(a.x-center.x,a.y-center.y)<16)break
    await guardedMove(center,120)
  }
  let sawMove=false
  for(let i=0;i<75;i++){
    if((await state(p)).road==='bridge')break
    assert.doesNotMatch(await p.locator('#mission span').textContent(),/Ring the storm bell/,'no death/restart')
    const f=await frame(p)
    if(f.residents.some(a=>a.x<-135))sawMove=true
    const pos=f.actors[0]
    const nearest=f.actors.slice(1).sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0]
    if(i%10===0)console.log(touch?'touch':'keyboard',i,await p.locator('#mission span').textContent(),JSON.stringify(f))
    // Repeat only the affordable targeted chain spell, and use a sword for
    // a close target. Touch Skill events use the real buttons.
    await press('Chain Lightning','e')
    if(touch&&nearest&&Math.hypot(nearest.x-pos.x,nearest.y-pos.y)<55)await press('Sword combo','j')
    await guardedMove(center,430)
  }
  const final=await state(p)
  assert.ok(sawMove,'a resident physically moved along the village lane')
  assert.equal(final.road,'bridge',JSON.stringify({final,frame:await frame(p),objective:await p.locator('#mission span').textContent()}))
  const notices=await p.evaluate(()=>window.shelterNotices)
  assert.ok(notices.includes('One villager reaches the bakehouse.'))
  assert.ok(notices.includes('The last villager is inside.') || !(await frame(p)).residents.length)
  await p.close()
  p=await open(final,touch)
  assert.doesNotMatch(await p.locator('#mission span').textContent(),/Hold the circle|sheltered/)
  assert.equal((await frame(p))?.residents.length??0,0)
  await p.close()
}
try {
  await verify(false)
  await verify(true)
  assert.deepEqual(errors,[])
  console.log('Emberfall shelter: both actual control paths, moving residents, in-progress retry and completed bridge restore passed.')
}finally{await browser.close()}
