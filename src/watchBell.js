// Two working bells draw actual watchmen out of their post. Kael can
// cross the other lane or clear the alerted sentries with ordinary combat.
export const WATCH_MIN=-3680
export const WATCH_WIDE=260
export const WATCH_END=9
export const WATCH_RING=3
export const WATCH_CROSS=5
export const WATCH_EXIT=6
export const WATCH_BELLS=[{x:-2730,o:-160,side:-1},{x:-2730,o:160,side:1}]
export const WATCH_POSTS=[{x:-2530,o:-34},{x:-2480,o:34}]
export const WATCH_BLOCKS=Object.freeze([
 {x0:-3370,x1:-3300,o0:108,o1:189,kind:'cairn'},
 {x0:-3080,x1:-3020,o0:-188,o1:-105,kind:'wall'},
 {x0:-2425,x1:-1950,o0:-68,o1:68,kind:'watchhouse'},
 {x0:-2350,x1:-2285,o0:-251,o1:-208,kind:'wall'},
 {x0:-2200,x1:-2140,o0:207,o1:250,kind:'cairn'},
 {x0:-1540,x1:-1480,o0:-218,o1:-96,kind:'wall'},
 {x0:-1330,x1:-1260,o0:93,o1:204,kind:'cairn'},
])
export const watchWidth=x=>122+(WATCH_WIDE-122)*Math.max(0,Math.min(1,(x+3650)/180,(-840-x)/380))
export const watchBlocked=(x,o)=>WATCH_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1)
export function readWatch(raw){
 let phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<=WATCH_END?raw.phase:0
 let bell=raw?.bell===1||raw?.bell===-1?raw.bell:0
 if(phase>WATCH_RING&&!bell)phase=WATCH_RING
 if(phase<=WATCH_RING)bell=0
 const mask=phase>=WATCH_RING&&Number.isInteger(raw?.mask)&&raw.mask>=0&&raw.mask<=3?raw.mask:0
 if(phase>WATCH_RING&&phase<=WATCH_EXIT&&raw?.rung!==true&&mask!==3){phase=WATCH_RING;bell=0}
 return {phase,bell,mask,rung:phase>WATCH_RING&&raw?.rung===true}
}
export const watchSide=(p,yAt)=>p.y>yAt(p.x)?1:-1
export const watchBell=(side,yAt)=>{
 const b=WATCH_BELLS[side===1?1:0]
 return {x:b.x,y:yAt(b.x)+b.o,side}
}
export const watchPost=(id,yAt)=>{
 const p=WATCH_POSTS[id]
 return {x:p.x,y:yAt(p.x)+p.o}
}
export const watchInvestigation=(side,id,yAt)=>{
 const x=-2755-id*53,o=side*(185-id*34)
 return{x,y:yAt(x)+o}
}
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export function watchMark(state,side=-1){
 const bell=state.bell||side,lane=-bell
 return [
  mark(-3450,0,'walk','Follow the cairns to the old watch'),
  mark(-3170,0,'fight','Clear the broken signal cairns',[
   ['bow',-3105,48],['hook',-3205,-35]]),
  mark(-2910,0,'walk','Reach the twin watch bells'),
  mark(-2730,side*160,'ring',side<0?'Ring the north bell or clear the watch':'Ring the south bell or clear the watch'),
  mark(-2860,lane*151,'walk','Circle back into the opposite lane'),
  mark(-2250,lane*151,'cross','Pass behind the watchhouse while the sentries investigate'),
  mark(-1770,lane*135,'walk','Leave the watch behind'),
  mark(-1430,0,'fight','Clear the shutter stair landing',[
   ['bow',-1355,-85],['tar',-1450,-5],['guard',-1510,45]]),
  mark(-970,0,'walk','Reach the lower beacon'),
 ][state.phase]
}
export function watchPoint(state,side,yAt){
 const m=watchMark(state,side)
 return m?{...m,y:yAt(m.x)+m.offset}:null
}
export function watchCheckpoint(state,yAt){
 if(!state.phase)return{x:-3530,y:yAt(-3530)}
 if(state.phase===WATCH_RING)return{x:-2910,y:yAt(-2910)}
 if(state.phase===WATCH_RING+1){
  // Ringing is saved, but the guards walk from their posts again on reload.
  // Start by the bell (or the cleared court), never in their path.
  const p=watchBell(state.bell,yAt)
  return{x:p.x-24,y:p.y}
 }
 if(state.phase===WATCH_END)return{x:-970,y:yAt(-970)}
 const p=watchPoint({...state,phase:state.phase-1},state.bell||-1,yAt)
 return{x:p.x,y:p.y}
}
