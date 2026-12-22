// Ash quarter: an actual textile street with two independent choices of
// approach. Corridor-relative geometry keeps the route continuous with the
// old shutter row and cistern; only this stretch is widened.
export const TEXTILE_BEAT=2
export const TEXTILE_END=14
export const TEXTILE_WIDE=285
export const textileWidth=x=>{
  const ramp=Math.max(0,Math.min(1,(x+3560)/180,(-1190-x)/240))
  return 123+(TEXTILE_WIDE-123)*ramp
}
const block=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const TEXTILE_BLOCKS=Object.freeze([
  block(-3280,-2860,-75,80,'loom'),
  block(-3190,-3135,-242,-202,'bales'),
  block(-3055,-2995,-135,-102,'bales'),
  block(-3030,-2965,208,249,'bales'),
  block(-2530,-2508,-285,-60,'screen'),
  block(-2380,-2358,45,285,'screen'),
  block(-2070,-1610,-70,70,'trough'),
  block(-2010,-1950,-241,-200,'bales'),
  block(-1860,-1800,100,135,'bales'),
  block(-1740,-1680,211,251,'bales'),
])
export const TEXTILE_GATES=Object.freeze([
  {x:-2690,half:13,gap:-150,opening:38,opens:5,kind:'counterweight'},
  {x:-2240,half:13,gap:160,opening:42,opens:0,kind:'frame'},
  {x:-1410,half:13,gap:0,opening:38,opens:13,kind:'shutter'},
])
export function textileBlocked(x,o,phase){
  return TEXTILE_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1)||
    TEXTILE_GATES.some(g=>Math.abs(x-g.x)<=g.half&&
      (phase<g.opens||Math.abs(o-g.gap)>=g.opening))
}
export function readTextile(raw){
  let phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<TEXTILE_END?raw.phase:0
  let lane=raw?.lane===-1||raw?.lane===1?raw.lane:0
  let dyeLane=raw?.dyeLane===-1||raw?.dyeLane===1?raw.dyeLane:0
  if(phase>0&&!lane)phase=0
  if(phase>9&&!dyeLane)phase=9
  if(!phase)lane=0
  if(phase<10)dyeLane=0
  return {phase,lane,dyeLane}
}
const mark=(x,o,action,name,squad)=>({x,offset:o,action,name,...(squad?{squad}:{})})
const loomPickets=side=>side<0?
  [['bow',-3070,-205],['net',-3180,-155],['guard',-3105,-155]]:
  [['tar',-3100,180],['hook',-3190,145],['guard',-3000,165]]
const dyePickets=side=>side<0?
  [['rod',-1930,-155],['bow',-1750,-210],['tar',-1835,-150]]:
  [['net',-2020,165],['guard',-1900,220],['bow',-1745,164]]
export function textileMark(state,side=-1){
  const l=state.lane||side,d=state.dyeLane||side
  return [
    mark(-3375,side*165,'choose','Choose the north loom walk or south cart lane'),
    mark(-3120,l*165,'fight',l<0?'Clear the loom-walk pickets':'Clear the cart-lane patrol',loomPickets(l)),
    mark(-2810,l*165,'walk','Pass the far end of the loom house'),
    mark(-2728,-150,'walk','Reach the drying-frame counterweight'),
    mark(-2728,-150,'cut','Cut the counterweight rope with your sword'),
    mark(-2640,-150,'walk','Pass the raised drying shutter'),
    mark(-2440,0,'fight','Clear the cloth-drying yard',[
      ['bow',-2410,-140],['guard',-2460,25],['rod',-2490,105],
    ]),
    mark(-2295,160,'walk','Follow the far side of the canvas screen'),
    mark(-2190,160,'walk','Cross the south drying frame'),
    mark(-2130,side*155,'choose','Choose a bank of the dye trough'),
    mark(-1875,d*155,'fight',d<0?'Break the rod guard on the north bank':'Flank the pickets on the south bank',dyePickets(d)),
    mark(-1540,d*155,'walk','Reach the drained end of the dye trough'),
    mark(-1480,0,'use','Lift the shutter bar'),
    mark(-1159,0,'walk','Leave the textile yard for the servant alley'),
  ][state.phase]
}
export const textilePoint=(state,side,yAt)=>{
  const m=textileMark(state,side)
  return {...m,y:yAt(m.x)+m.offset}
}
export function textileSide(p,yAt){return p.y-yAt(p.x)>0?1:-1}
export function textileCheckpoint(state,yAt){
  if(!state.phase)return null
  const prev={...state,phase:state.phase-1}
  const side=prev.phase===0?state.lane:prev.phase===9?state.dyeLane:state.lane
  const p=textilePoint(prev,side,yAt)
  return {x:p.x,y:p.y}
}
