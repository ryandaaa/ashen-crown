// Occupied cloth arcade. The two shop walks meet at alternating inspection
// pools; actual timber and stacked stock interrupt each moving lantern fan.
import {clipMarketRay} from './marketCrossing.js'
export const ARCADE_MIN=-4550
export const ARCADE_WIDE=238
export const ARCADE_GATE={x:-2360,half:12,gap:153,opening:35,opens:10}
export const ARCADE_END=13
export const arcadeWidth=x=>106+(ARCADE_WIDE-106)*Math.max(0,Math.min(1,(x+4510)/180,(-1870-x)/260))
const box=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const ARCADE_BLOCKS=Object.freeze([
  box(-4050,-3520,-83,83,'shop'),
  box(-3980,-3890,-233,-197,'bales'),
  box(-3920,-3710,139,218,'baskets'),
  box(-3390,-3040,52,76,'stock'),
  box(-3285,-3170,-235,-198,'bales'),
  box(-2880,-2510,-76,-52,'stock'),
  box(-2700,-2600,195,235,'baskets'),
  box(-2245,-2165,-142,-45,'bales'),
])
export const ARCADE_LAMPS=Object.freeze([
  {x:-3210,side:1,travel:32,half:147,period:6.4},
  {x:-2690,side:-1,travel:36,half:148,period:7.1},
])
export function arcadeBlocked(x,o,phase){
  if(ARCADE_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  const g=ARCADE_GATE
  return Math.abs(x-g.x)<=g.half&&(phase<g.opens||Math.abs(o-g.gap)>=g.opening)
}
export function arcadeLamp(raw,time,yAt){
  const x=raw.x+Math.sin(time*Math.PI*2/raw.period)*raw.travel
  const y=yAt(x)+raw.side*207
  return {...raw,x,y,farY:y-raw.side*414}
}
export function arcadeSeen(p,time,yAt,blocked){
  for(const raw of ARCADE_LAMPS){
    const lamp=arcadeLamp(raw,time,yAt),f=(p.y-lamp.y)/(lamp.farY-lamp.y)
    if(f<=.04||f>1||Math.abs(p.x-lamp.x)>lamp.half*f)continue
    if(!clipMarketRay(lamp,p,blocked).covered)return lamp
  }
  return null
}
export function readArcade(raw){
  let phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<ARCADE_END?raw.phase:0
  let lane=raw?.lane===1||raw?.lane===-1?raw.lane:0
  if(phase>=2&&!lane)phase=1
  if(phase<2)lane=0
  return {phase,lane}
}
const mark=(x,offset,action,name)=>({x,offset,action,name})
export const arcadeSide=(p,yAt)=>p.y>yAt(p.x)?1:-1
export function arcadeMark(state,side=-1){
  const lane=state.lane||side
  return [
    mark(-4270,0,'walk','Enter the shuttered cloth arcade'),
    mark(-4135,side*156,'choose','Choose the covered walk or the basket lane'),
    mark(-3970,lane<0?-156:110,'walk',lane<0?'Follow the wall of the shuttered shops':'Enter the gap beside the flower baskets'),
    mark(-3650,lane<0?-156:110,'walk',lane<0?'Pass the closed shopfronts':'Slip between the shop wall and basket stall'),
    mark(-3480,lane*156,'walk','Reach the end of the shop row'),
    mark(-3410,-155,'walk','Take cover behind the folded bolts'),
    mark(-3030,-155,'walk','Cross behind the first inspector’s lantern'),
    mark(-2970,155,'walk','Change sides beyond the inspection pool'),
    mark(-2445,155,'walk','Cross behind the second stock screen'),
    mark(-2402,153,'use','Lift the covered wicket latch'),
    mark(-2305,153,'walk','Pass through the opened wicket'),
    mark(-2050,0,'walk','Return to the cloth market lane'),
    mark(-1831,0,'walk','Slip behind the cloth stalls'),
  ][state.phase]
}
export function arcadePoint(state,side,yAt){
  const m=arcadeMark(state,side)
  return {...m,y:yAt(m.x)+m.offset}
}
export function arcadeCheckpoint(state,yAt){
  if(!state.phase)return{x:-4420,y:yAt(-4420)}
  const previous=arcadePoint({...state,phase:state.phase-1},state.lane||-1,yAt)
  return{x:previous.x,y:previous.y}
}
