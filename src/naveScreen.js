// A hinged oak rood screen swings into its side recess as Kael walks the
// handle round the pivot. The handle path, solid leaf and art share geometry.
export const NAVE_MIN=-4380
export const NAVE_WIDE=228
export const NAVE_END=11
export const NAVE_PIVOT_PHASE=3
export const NAVE_PIVOT={x:-3200,offset:-76,length:153,half:9}
export const NAVE_POSTERN={x:-2300,half:14,side:150,opening:33,main:45}
export const naveWidth=x=>101+(NAVE_WIDE-101)*Math.max(0,Math.min(1,(x+4340)/200,(-1760-x)/255))
const box=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const NAVE_BLOCKS=Object.freeze([
  box(-4020,-3900,-178,-104,'stall'),
  box(-3915,-3810,76,174,'stall'),
  box(-3670,-3540,-42,51,'pillar'),
  box(-3450,-3380,152,210,'stall'),
  box(-3020,-2900,-182,-99,'stall'),
  box(-2820,-2710,57,173,'stall'),
  box(-2605,-2470,-55,78,'stall'),
  box(-2490,-2380,-205,-142,'stall'),
  box(-2190,-2110,70,164,'pillar'),
  box(-2050,-1940,-155,-68,'stall'),
])
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export function readNave(raw){
  const phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<NAVE_END?raw.phase:0
  const turn=phase<NAVE_PIVOT_PHASE?0:phase>NAVE_PIVOT_PHASE?1:
    Number.isFinite(raw?.turn)?clamp(raw.turn,0,1):0
  return {phase,turn}
}
export const NAVE_FINISHED=Object.freeze({phase:NAVE_END,turn:1})
export function naveLeaf(t){
  const p=NAVE_PIVOT,angle=Math.PI/2+clamp(t,0,1)*Math.PI/2
  return {x:p.x+Math.cos(angle)*p.length,offset:p.offset+Math.sin(angle)*p.length}
}
export function naveGrip(t,yAt){
  const p=NAVE_PIVOT,angle=Math.PI/2+clamp(t,0,1)*Math.PI/2
  const x=p.x+Math.cos(angle)*(p.length+24)-22,offset=p.offset+Math.sin(angle)*(p.length+24)
  return {x,y:yAt(x)+offset,offset}
}
function leafDistance(x,o,t){
  const p=NAVE_PIVOT,q=naveLeaf(t),dx=q.x-p.x,dy=q.offset-p.offset
  const f=clamp(((x-p.x)*dx+(o-p.offset)*dy)/(dx*dx+dy*dy),0,1)
  return Math.hypot(x-p.x-f*dx,o-p.offset-f*dy)
}
export function naveBlocked(x,o,state){
  if(NAVE_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  if(leafDistance(x,o,state.turn)<=NAVE_PIVOT.half)return true
  if(Math.abs(x-NAVE_PIVOT.x)<=12&&Math.abs(o)>=76)return true
  const g=NAVE_POSTERN
  if(Math.abs(x-g.x)<=g.half)
    return Math.abs(o-g.side)>=g.opening&&(state.phase<9||Math.abs(o)>=g.main)
  return false
}
export function naveHandleNear(state,p,yAt){
  const g=naveGrip(state.turn,yAt)
  return Math.hypot(p.x-g.x,(p.y-g.y)*1.4)<27
}
// Turning is tied to real displacement around the leaf; staying still,
// dashing, leaving the grip or releasing Guard never advances the hinge.
export function turnNave(state,p,before,guard,yAt){
  const g=naveGrip(state.turn,yAt)
  const moved=Math.hypot(p.x-before.x,p.y-before.y)
  if(p.dash>0||Math.hypot(p.x-g.x,p.y-g.y)>43)return 'released'
  if(moved<.1)return null
  if(!guard)return 'released'
  const next=naveGrip(Math.min(1,state.turn+.09),yAt),prev=naveGrip(Math.max(0,state.turn-.09),yAt)
  const dist=q=>Math.hypot(p.x-q.x,p.y-q.y)
  const change=Math.min(.065,moved/205)
  if(dist(next)<dist(g)-.1)state.turn=clamp(state.turn+change,0,1)
  else if(dist(prev)<dist(g)-.1)state.turn=clamp(state.turn-change,0,1)
  if(state.turn>=.94&&dist(naveGrip(1,yAt))<11){state.turn=1;return 'latched'}
  return null
}
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export const NAVE_STOPS=Object.freeze([
  mark(-4170,0,'walk','Enter the outer cloister'),
  mark(-3840,-10,'fight','Clear the broken choir stalls',[
    ['bow',-3760,-135],['rod',-3880,-50],['guard',-3800,36],
  ]),
  mark(-3390,96,'walk','Reach the hinge of the old rood screen'),
  mark(-3200,0,'pivot','Take the oak screen handle'),
  mark(-3100,0,'walk','Pass through the opened rood screen'),
  mark(-2810,-10,'fight','Clear the ambulatory',[
    ['bow',-2760,-155],['tar',-2850,-20],['hook',-2870,40],['guard',-2730,0],
  ]),
  mark(-2480,150,'walk','Find the lay passage behind the closed grille'),
  mark(-2220,150,'walk','Follow the narrow lay passage'),
  mark(-2250,0,'use','Unbar the main grille from inside'),
  mark(-2070,-12,'fight','Clear the foot of the nave stair',[
    ['bow',-2000,115],['net',-2040,20],['rod',-2120,-45],
  ]),
  mark(-1760,0,'walk','Find the first stair beneath the nave'),
])
export function navePoint(state,engaged,yAt){
  if(state.phase===NAVE_PIVOT_PHASE)return {...naveGrip(state.turn+(engaged ? .10 : 0),yAt),
    action:'pivot',name:engaged?'Hold Guard and walk the screen into its recess':'Take the oak screen handle'}
  const p=NAVE_STOPS[state.phase];return {...p,y:yAt(p.x)+p.offset}
}
export function naveCheckpoint(state,yAt){
  if(!state.phase)return {x:-4290,y:yAt(-4290)}
  if(state.phase===NAVE_PIVOT_PHASE)return naveGrip(state.turn,yAt)
  if(state.phase===NAVE_PIVOT_PHASE+1)return naveGrip(1,yAt)
  const p=NAVE_STOPS[state.phase-1];return {x:p.x,y:yAt(p.x)+p.offset}
}
