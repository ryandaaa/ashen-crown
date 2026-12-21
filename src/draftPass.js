// The hills' draft gate doubles as its last windbreak when pinned open.
export const DRAFT_START=775
export const DRAFT_END=1660
export const DRAFT_GATE=1300
export const DRAFT_OPEN=9
export const DRAFT_WALLS=[
  {left:820,right:980,offset:-32,half:10},
  {left:1065,right:1200,offset:12,half:10},
]
export const OPEN_HOOD={left:1300,right:1454,offset:-68,half:9}
export const DRAFT_STOPS=[
  {x:770,offset:50,action:'walk',name:'Find the lee of the signal wall'},
  {x:900,offset:50,action:'fight',name:'Clear the lower signal court',
    squad:[['hook',882,69],['guard',929,39],['tar',959,73]]},
  {x:1018,offset:52,action:'walk',name:'Go around the end of the windbreak'},
  {x:1025,offset:-55,action:'walk',name:'Climb to the upper terrace'},
  {x:1138,offset:-55,action:'fight',name:'Clear the exposed shutter court',
    squad:[['guard',1109,-65],['net',1162,-50],['crossbow',1191,-82]]},
  {x:1233,offset:-53,action:'walk',name:'Pass the upper wall’s end'},
  {x:1244,offset:64,action:'walk',name:'Reach the draft gate’s lee catch'},
  {x:1263,offset:64,action:'latch',name:'Release the draft gate’s hinge'},
  {x:1278,offset:-48,action:'latch',name:'Pin the gate against the north wall'},
  {x:1362,offset:4,action:'walk',name:'Cross behind the open wind hood'},
  {x:1507,offset:35,action:'fight',name:'Clear the final signal landing',
    squad:[['rod',1495,-17],['hook',1545,46],['guard',1572,11]]},
  {x:1827,offset:0,action:'walk',name:'Follow the descent to the runner’s slate'},
]
export const readDraft=value=>Number.isInteger(value)&&value>=0&&value<DRAFT_STOPS.length?value:0
export function draftPoint(phase,yAt){
  const p=DRAFT_STOPS[phase]
  return {...p,y:yAt(p.x)+p.offset}
}
export const draftWalls=phase=>phase>=DRAFT_OPEN?[...DRAFT_WALLS,OPEN_HOOD]:DRAFT_WALLS
export function draftBlocked(x,offset,phase){
  // The gate is held across the whole passage until both catches are seated.
  if(phase<DRAFT_OPEN&&Math.abs(x-DRAFT_GATE)<=11)return true
  return draftWalls(phase).some(w=>x>=w.left&&x<=w.right&&Math.abs(offset-w.offset)<=w.half)
}
export function inDraft(x){return x>=DRAFT_START&&x<=DRAFT_END}
export function draftSheltered(x,offset,phase){
  // North winds leave a lee shadow immediately downwind of the actual wall.
  // The same geometry supplies collision and the rendered wind streaks.
  return draftWalls(phase).some(w=>x>w.left&&x<w.right&&offset>w.offset+w.half&&offset<w.offset+w.half+105)
}
export function draftStrength(time){
  // A real varying force, not an objective countdown. The player can keep
  // moving at all phases, brace against it, or take shelter.
  return 32+112*Math.pow((1+Math.sin(time*1.9-.6))*.5,2)
}
export function draftDisplacement(x,offset,phase,time,dt,guard=false,dash=false){
  if(!inDraft(x)||draftSheltered(x,offset,phase))return 0
  return draftStrength(time)*dt*(guard?.14:dash?.18:1)
}
