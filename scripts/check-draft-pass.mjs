import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { pathY } from "../src/campaign.js";
import { BEACON_CAMPAIGN } from '../src/beaconCathedral.js'
import { DRAFT_STOPS,DRAFT_GATE,draftPoint } from '../src/draftPass.js'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const url = new URL("../dist/Ashen-Crown.html", import.meta.url).href;
const yAt = (x) => pathY(BEACON_CAMPAIGN.path, x);
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4);
const errors = [];
async function open(save, mobile = false) {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1280, height: 800 },
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    offline: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(90000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript((save) => {
    localStorage.setItem("ashen-v1", JSON.stringify(save));
    const ellipse = CanvasRenderingContext2D.prototype.ellipse;
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (
        this.canvas.isConnected &&
        ((rx === 22 && ry === 8) || (rx === 43 && ry === 47))
      ) {
        const now = performance.now(),
          f = (window.draftFrame ??= { shadows: [] });
        if (f.now !== now) {
          f.now = now;
          f.shadows = [];
        }
        if (rx === 22) f.shadows.push({ x, y });
        else {
          f.player = { x, y: y + 31 };
          const { e, f: top } = this.getTransform();
          f.camera = { e, top, w: this.canvas.width, h: this.canvas.height };
        }
      }
      return ellipse.call(this, x, y, rx, ry, ...args);
    };
  }, save);
  await p.goto(url);
  try {
    await p.waitForSelector("#hud", { timeout: 120000 });
  } catch (error) {
    // Chromium file:// startup is occasionally slow or loses its local save.
    // Retry the same seed, never synthesize a replacement checkpoint.
    if (errors.length) throw new Error(errors.join("; "), { cause: error });
    console.log("Retrying the exact checkpoint after a slow file:// startup.");
    await p.reload();
    await p.waitForSelector("#hud", { timeout: 120000 });
  }
  await p.clock.install();
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 5000));
  return p;
}
const frame = (p) => p.evaluate(() => window.draftFrame);
const save = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("ashen-v1")));
async function move(p, goal, extras = []) {
  const pos = (await frame(p)).player,
    dx = goal.x - pos.x,
    dy = goal.y - pos.y;
  const keys = [
    ...(Math.abs(dx) > 3 && Math.abs(dx) >= Math.abs(dy) * 0.48
      ? [dx > 0 ? "d" : "a"]
      : []),
    ...(Math.abs(dy) > 3 && Math.abs(dy) >= Math.abs(dx) * 0.48
      ? [dy > 0 ? "s" : "w"]
      : []),
    ...extras,
  ];
  for (const k of keys) await p.keyboard.down(k);
  await p.clock.runFor(70);
  for (const k of keys) await p.keyboard.up(k);
}
async function walk(p, goal, stop = 14, until = () => false) {
  for (let i = 0; i < 500; i++) {
    if ((await until()) || dist((await frame(p)).player, goal) < stop) return;
    await move(p, goal);
  }
  assert.fail(
    "Cannot reach " + JSON.stringify({ goal, frame: await frame(p) }),
  );
}
async function aim(p, foe) {
  const {
    camera: { e, top, w, h },
  } = await frame(p);
  await p.mouse.move(
    Math.max(1, Math.min(1279, ((foe.x + e) * 1280) / w)),
    Math.max(1, Math.min(799, ((foe.y + top - 28) * 800) / h)),
  );
}
async function shot(p, name) {
  if (process.env.ASHEN_DRAFT_SHOTS)
    await p.screenshot({
      path: process.env.ASHEN_DRAFT_SHOTS + "-" + name + ".png",
      timeout: 90000,
    });
}


const seed={campaign:{chapter:5,layout:2,beat:7}}
const phase=async p=>(await save(p)).campaign.draft||0
const stage=async p=>(await save(p)).campaign.beat
const point=n=>draftPoint(n,yAt)
const interact=p=>p.locator('#interact')
async function enableGuard(p){
  await p.keyboard.down('k')
  await p.clock.runFor(100)
}
async function combat(p,n){
  const goal=point(n)
  for(let i=0;i<1100&&await phase(p)===n;i++){
    const f=await frame(p),pos=f.player
    const enemy=f.shadows.filter(s=>dist(s,pos)>13).sort((a,b)=>dist(a,pos)-dist(b,pos))[0]
    if(enemy){
      await p.keyboard.down('j')
      await move(p,dist(enemy,pos)>28?enemy:pos,[
        ...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[]),
      ])
      await p.keyboard.up('j')
    }else await move(p,goal)
  }
  assert.equal(await phase(p),n+1,JSON.stringify(await frame(p)))
}
async function blockedGate(p,n){
  await walk(p,{x:DRAFT_GATE-35,y:yAt(DRAFT_GATE-35)},7)
  await p.keyboard.down('d')
  await p.clock.runFor(280)
  await p.keyboard.press('Space')
  await p.clock.runFor(450)
  await p.keyboard.up('d')
  assert.ok((await frame(p)).player.x<DRAFT_GATE,JSON.stringify(await frame(p)))
  assert.equal(await phase(p),n)
}
let mobileSeed
try{
  let p=await open(seed)
  await enableGuard(p)
  for(let n=0;n<DRAFT_STOPS.length;n++){
    const goal=point(n)
    console.log('Draft phase '+n+' '+goal.name)
    if(n===2){
      // Exact cleared checkpoint is in the lee of the lower wall. Stand
      // without Guard and verify that even a full gust cannot push Kael.
      const before=(await frame(p)).player
      await p.keyboard.up('k')
      await p.clock.runFor(1100)
      await enableGuard(p)
      assert.ok(Math.abs((await frame(p)).player.y-before.y)<2)
      await shot(p,'lee')
    }
    if(n===3){
      // The end of the windbreak is exposed: the same player drifts south
      // without movement input. Guard makes the force manageable.
      const before=(await frame(p)).player
      await p.keyboard.up('k')
      await p.clock.runFor(1100)
      await enableGuard(p)
      assert.ok((await frame(p)).player.y-before.y>15,JSON.stringify(await frame(p)))
      await shot(p,'gust')
    }
    if(goal.action==='fight'){
      await combat(p,n)
      const actual=await save(p)
      await p.close()
      p=await open(actual)
      await enableGuard(p)
    }else if(goal.action==='latch'){
      if(n===7)mobileSeed=await save(p)
      await blockedGate(p,n)
      await walk(p,goal,8,async()=>await interact(p).isVisible())
      assert.match(await interact(p).textContent(),new RegExp(goal.name))
      if(n===7)await shot(p,'closed-gate')
      await p.keyboard.press('f')
      await p.clock.runFor(100)
      assert.equal(await phase(p),n+1)
      const actual=await save(p)
      await p.close()
      p=await open(actual)
      await enableGuard(p)
      if(n===7)await shot(p,'released-hinge')
    }else{
      await walk(p,goal,5,async()=>n===DRAFT_STOPS.length-1?await stage(p)===8:await phase(p)===n+1)
      if(n===DRAFT_STOPS.length-1)assert.equal(await stage(p),8)
      else assert.equal(await phase(p),n+1)
      if(n===9)await shot(p,'opened-hood')
    }
  }
  await p.close()
  p=await open(mobileSeed,true)
  const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
  const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const guard=await p.getByRole('button',{name:'Guard / parry'}).boundingBox()
  const g={id:1,x:guard.x+guard.width/2,y:guard.y+guard.height/2}
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  async function touchWalk(target,done){
    await touch('touchStart',[g,center])
    await p.clock.runFor(100)
    for(let i=0;i<500&&!(await done());i++){
      const pos=(await frame(p)).player,dx=target.x-pos.x,dy=target.y-pos.y,len=Math.max(1,Math.hypot(dx,dy))
      await touch('touchMove',[g,{...center,x:center.x+dx/len*stick.width*.38,y:center.y+dy/len*stick.height*.38}])
      await p.clock.runFor(60)
    }
    await touch('touchEnd',[])
    assert.ok(await done(),JSON.stringify(await frame(p)))
  }
  for(const n of [7,8]){
    await touchWalk(point(n),async()=>await interact(p).isVisible())
    await interact(p).tap()
    await p.clock.runFor(100)
    assert.equal(await phase(p),n+1)
  }
  await touchWalk(point(9),async()=>await phase(p)===10)
  await shot(p,'touch')
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Draft gate: real wind drift and lee, three groups, Flash Step collision, both pins, exact saves and touch passed.')
}finally{await browser.close()}
