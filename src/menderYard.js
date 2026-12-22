// The mender's burnt workshops share a narrow drain and a wheeled
// plank bridge. Moving the bridge sideways uses actual Guarded footwork.
export const MENDER_MIN=-6460
export const MENDER_END=10
export const MENDER_SLIDE=6
export const MENDER_CROSS=7
export const MENDER_BRIDGE={left:-4910,right:-4800,handle:-4932,from:-119,to:108,half:34}
export const MENDER_BLOCKS=[
  {x0:-6190,x1:-6107,o0:102,o1:208,kind:'rack'},
  {x0:-5740,x1:-5290,o0:-79,o1:82,kind:'shed'},
  {x0:-5630,x1:-5550,o0:-242,o1:-205,kind:'bales'},
  {x0:-5510,x1:-5415,o0:202,o1:246,kind:'rack'},
  {x0:-5150,x1:-5050,o0:-44,o1:20,kind:'rack'},
  {x0:-4770,x1:-4728,o0:-263,o1:71,kind:'wall'},
  {x0:-4770,x1:-4728,o0:146,o1:263,kind:'wall'},
  {x0:-4500,x1:-4438,o0:-211,o1:-131,kind:'bales'},
  {x0:-4320,x1:-4260,o0:126,o1:230,kind:'rack'},
]
export function menderWidth(x,original){
  if(x>-3820)return original(x)
  return 123+140*Math.max(0,Math.min(1,(x+6420)/170,(-3820-x)/390))
}
export function readMender(raw){
  let phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<=MENDER_END?raw.phase:0
  let lane=raw?.lane===1||raw?.lane===-1?raw.lane:0
  if(phase>=3&&!lane)phase=2
  if(phase<3)lane=0
  const b=MENDER_BRIDGE
  const offset=phase>=MENDER_CROSS?b.to:phase===MENDER_SLIDE&&Number.isFinite(raw?.offset)?Math.max(b.from,Math.min(b.to-2.000001,raw.offset)):b.from
  return {phase,lane,offset}
}
export function menderBlocked(x,o,state){
  if(MENDER_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  const b=MENDER_BRIDGE
  // Rail edges and the low wall: there is no invisible shortcut across the drain.
  return x>=b.left&&x<=b.right&&Math.abs(o-state.offset)>=b.half
}
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export const menderSide=(p,yAt)=>p.y>yAt(p.x)?1:-1
export function menderContact(state,p,yAt){
  const b=MENDER_BRIDGE
  return Math.abs(p.x-b.handle)<18&&Math.abs(p.y-yAt(p.x)-state.offset)<19
}
export function shiftMender(state,p,before,guard,yAt){
  if(state.phase!==MENDER_SLIDE||!guard||p.dash>0||!menderContact(state,before,yAt)||Math.abs(p.x-MENDER_BRIDGE.handle)>=18)return false
  const dy=(p.y-yAt(p.x))-(before.y-yAt(before.x))
  if(Math.abs(dy)<=.0001)return false
  state.offset=Math.max(MENDER_BRIDGE.from,Math.min(MENDER_BRIDGE.to,state.offset+dy))
  if(state.offset>=MENDER_BRIDGE.to-2){state.offset=MENDER_BRIDGE.to;return true}
  return false
}
export function menderMark(state,side=-1,contact=false){
 const lane=state.lane||side,b=MENDER_BRIDGE
 return [
  mark(-6250,0,'walk','Enter the burnt menders’ yard'),
  mark(-6020,0,'fight','Clear the abandoned repair bench',[
    ['guard',-6070,-55],['bow',-5940,-114],['hook',-5980,45]]),
  mark(-5840,side*155,'choose','Choose the roofed walk or open frame lane'),
  mark(-5535,lane*153,'fight',lane<0?'Clear the roofed walk':'Clear the open frame lane',lane<0?
    [['tar',-5650,-153],['bow',-5410,-150],['guard',-5500,-145]]:
    [['net',-5650,152],['rod',-5510,147],['hook',-5410,153]]),
  mark(-5225,lane*155,'walk','Pass the end of the repair sheds'),
  mark(b.handle,b.from,'walk','Find the rolling bridge handle'),
  mark(b.handle,contact!==false?b.to+contact:state.offset,'slide','Hold Guard beside the handle and walk south to align the bridge'),
  mark(-4680,b.to,'walk','Cross the aligned bridge and stone opening'),
  mark(-4460,8,'fight','Clear the far workshop entrance',[
    ['bow',-4380,-92],['tar',-4490,-35],['guard',-4545,85]]),
  mark(-3960,0,'walk','Reach the tailor’s houses'),
 ][state.phase]
}
export function menderPoint(state,side,yAt,contact=false){
 const m=menderMark(state,side,contact)
 return m?{...m,y:yAt(m.x)+m.offset}:null
}
export function menderCheckpoint(state,yAt){
 const b=MENDER_BRIDGE
 if(!state.phase)return{x:-6340,y:yAt(-6340)}
 if(state.phase===MENDER_SLIDE||state.phase===MENDER_CROSS)return{x:b.handle,y:yAt(b.handle)+state.offset}
 if(state.phase===MENDER_END)return{x:-3960,y:yAt(-3960)}
 const p=menderPoint({...state,phase:state.phase-1},state.lane||-1,yAt)
 return{x:p.x,y:p.y}
}
