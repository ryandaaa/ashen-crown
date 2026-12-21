// Read rendered actor positions only. Real keys and touch controls drive every
// movement; the only state written is the initial or exact produced save.
export async function openCampaign(browser, seed, errors, mobile=false) {
  const p=await browser.newPage({
    viewport:mobile?{width:844,height:390}:{width:1280,height:800},
    ...(mobile?{isMobile:true,hasTouch:true}:{}),offline:true,reducedMotion:'reduce',
  })
  p.setDefaultTimeout(120000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(save=>{
    localStorage.setItem('ashen-v1',JSON.stringify(save))
    const ellipse=CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
      if(this.canvas.isConnected&&((rx===22&&ry===8)||(rx===43&&ry===47)||(rx===38&&ry===8))){
        const now=performance.now(),f=(window.fieldFrame??={shadows:[],riders:[]})
        if(f.now!==now){f.now=now;f.shadows=[];f.riders=[];f.hadda=null}
        if(rx===22)f.shadows.push({x,y})
        else if(rx===38)f.riders.push({x:x-1,y:y-3})
        else{
          f.player={x,y:y+31}
          const {e,f:top}=this.getTransform()
          f.camera={e,top,w:this.canvas.width,h:this.canvas.height}
        }
      }
      return ellipse.call(this,x,y,rx,ry,...args)
    }
    const rotate=CanvasRenderingContext2D.prototype.rotate
    CanvasRenderingContext2D.prototype.rotate=function(angle){
      const f=window.fieldFrame
      if((angle===-.91||angle===-.12)&&this.canvas.isConnected&&f?.camera){
        const m=this.getTransform()
        f.hadda={x:m.e-f.camera.e-m.a*12,y:m.f-f.camera.top+18,low:angle===-.91}
      }
      return rotate.call(this,angle)
    }
  },seed)
  const url=new URL('../dist/Ashen-Crown.html',import.meta.url).href
  await p.goto(url)
  try{await p.waitForSelector('#hud')}catch(e){
    if(errors.length)throw e
    await p.reload()
    await p.waitForSelector('#hud')
  }
  await p.clock.install()
  await p.clock.pauseAt(await p.evaluate(()=>Date.now()+5000))
  return p
}
export const frame=p=>p.evaluate(()=>window.fieldFrame)
export const save=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
export const iso=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.4)
export async function guard(p){await p.keyboard.down('k');await p.clock.runFor(100)}
export async function move(p,goal,extras=[]){
  const pos=(await frame(p)).player,dx=goal.x-pos.x,dy=goal.y-pos.y
  const keys=[
    ...(Math.abs(dx)>3&&Math.abs(dx)>=Math.abs(dy)*.48?[dx>0?'d':'a']:[]),
    ...(Math.abs(dy)>3&&Math.abs(dy)>=Math.abs(dx)*.48?[dy>0?'s':'w']:[]),...extras,
  ]
  for(const key of keys)await p.keyboard.down(key)
  await p.clock.runFor(70)
  for(const key of keys)await p.keyboard.up(key)
}
export async function drive(p,goal,done,limit=500){
  for(let i=0;i<limit;i++){
    if(await done())return
    await move(p,goal)
  }
  throw Error('Could not reach '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
}
export async function combat(p,goal,done,limit=1000){
  for(let i=0;i<limit;i++){
    if(await done())return
    const f=await frame(p),pos=f.player
    const enemy=f.shadows.filter(s=>iso(s,pos)>13&&(!f.hadda||iso(s,f.hadda)>18)).sort((a,b)=>iso(a,pos)-iso(b,pos))[0]
    if(!enemy){await move(p,goal);continue}
    await p.keyboard.down('j')
    await move(p,iso(enemy,pos)>30?enemy:pos,[
      ...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[]),
    ])
    await p.keyboard.up('j')
  }
  throw Error('Combat did not finish '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
}
export async function touchControls(p){
  const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
  const gb=await p.getByRole('button',{name:'Guard / parry'}).boundingBox()
  const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const g={id:1,x:gb.x+gb.width/2,y:gb.y+gb.height/2}
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  return async function walk(target,done){
    await touch('touchStart',[g,center])
    await p.clock.runFor(100)
    for(let i=0;i<500&&!(await done());i++){
      const pos=(await frame(p)).player,dx=target.x-pos.x,dy=target.y-pos.y,len=Math.max(1,Math.hypot(dx,dy))
      await touch('touchMove',[g,{...center,x:center.x+dx/len*stick.width*.38,y:center.y+dy/len*stick.height*.38}])
      await p.clock.runFor(60)
    }
    await touch('touchEnd',[])
    if(!(await done()))throw Error('Touch crossing failed '+JSON.stringify(await frame(p)))
  }
}
export async function screenshot(p,prefix,name){
  if(prefix)await p.screenshot({path:prefix+'-'+name+'.png',timeout:120000})
}
