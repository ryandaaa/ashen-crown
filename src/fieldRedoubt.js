// The abandoned redoubt precedes the old Crimson Fields wheel tracks.
// A single authored game-space rider can break the wooden gap in the
// yard fence only when its moving frame actually reaches the gap.
export const REDOUBT_MIN=-4500
export const REDOUBT_WIDE=266
export const REDOUBT_END=13
export const REDOUBT_LURE=7
export const REDOUBT_HIDE=8
export const REDOUBT_GATE={x:-2520,half:13,gap:90,opening:41}
export const REDOUBT_TRENCH={left:-2910,right:-2830,gap:90,opening:32}
export const REDOUBT_CHARGE={id:'redoubt',from:-2290,to:-2820,offset:90,half:19,delay:0,period:1000000,speed:428}
export const redoubtWidth=x=>171+(REDOUBT_WIDE-171)*Math.max(0,Math.min(1,(x+4470)/200,(-1850-x)/320))
const box=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const REDOUBT_BLOCKS=Object.freeze([
  box(-4180,-4090,-258,-185,'stakes'),
  box(-4050,-3960,112,210,'wagon'),
  box(-3660,-3200,-78,80,'shelter'),
  box(-3535,-3460,-259,-198,'stakes'),
  box(-3500,-3415,196,260,'wagon'),
  box(-3110,-3060,-98,32,'bank'),
  box(-2730,-2600,-56,-28,'bank'),
  box(-2420,-2340,-237,-142,'stakes'),
  box(-2190,-2120,128,242,'wagon'),
])
export function redoubtBlocked(x,o,open){
  if(REDOUBT_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  const t=REDOUBT_TRENCH,g=REDOUBT_GATE
  if(x>=t.left&&x<=t.right&&Math.abs(o-t.gap)>=t.opening)return true
  return Math.abs(x-g.x)<=g.half&&(!open||Math.abs(o-g.gap)>=g.opening)
}
export function readRedoubt(raw,legacy=false){
  if(legacy&&!raw)return {phase:REDOUBT_END,lane:-1,open:true}
  let phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<=REDOUBT_END?raw.phase:0
  let lane=raw?.lane===1||raw?.lane===-1?raw.lane:0
  if(phase>=3&&!lane)phase=2
  if(phase<3)lane=0
  const open=phase>REDOUBT_HIDE||phase===REDOUBT_HIDE&&raw?.open===true
  return {phase,lane,open}
}
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export const redoubtSide=(p,yAt)=>p.y>yAt(p.x)?1:-1
export function redoubtMark(state,side=-1){
  const lane=state.lane||side
  return [
    mark(-4205,0,'walk','Enter the abandoned fieldworks'),
    mark(-3950,0,'fight','Clear the broken camp line',[
      ['bow',-3880,-136],['guard',-4024,-38],['rod',-3965,33],
    ]),
    mark(-3760,side*155,'choose','Choose the upper earthwork or the wagon lane'),
    mark(-3440,lane*151,'fight',lane<0?'Clear the upper earthwork':'Clear the overturned wagons',lane<0?
      [['rod',-3540,-151],['bow',-3330,-152],['guard',-3420,-145]]:
      [['tar',-3500,146],['hook',-3370,150],['net',-3570,162]]),
    mark(-3140,lane*155,'walk','Reach the end of the ruined camp'),
    mark(-2955,90,'walk','Find the plank span at the ditch'),
    mark(-2780,90,'walk','Cross the narrow ditch span'),
    mark(-2675,90,'lure','Draw the rider into the marked rut'),
    mark(-2665,12,'hide','Step out of the rut to break the wooden gate'),
    mark(-2440,90,'walk','Pass the splintered gate'),
    mark(-2300,-23,'fight','Clear the far fieldwork',[
      ['bow',-2230,-140],['tar',-2280,45],['guard',-2370,-36],
    ]),
    mark(-2050,-66,'walk','Follow the abandoned earthwork'),
    mark(-1772,106,'walk','Reach the sunken wheel tracks'),
  ][state.phase]
}
export function redoubtPoint(state,side,yAt){
  const m=redoubtMark(state,side)
  return m?{...m,y:yAt(m.x)+m.offset}:null
}
export function redoubtCheckpoint(state,yAt){
  if(!state.phase)return{x:-4340,y:yAt(-4340)}
  // Restore behind the lane during the armed charge, never inside it.
  if(state.phase===REDOUBT_HIDE)return{x:-2665,y:yAt(-2665)+12}
  const p=redoubtPoint({...state,phase:state.phase-1},state.lane||-1,yAt)
  return{x:p.x,y:p.y}
}
