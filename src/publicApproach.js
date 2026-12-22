// The city approach is built around a broken drain and a barred postern.
// The salvaged timber is carried, not teleported; fitting it makes a walkable
// bridge. The lower postern is opened from its sheltered side.
export const PUBLIC_MIN=-3730
export const PUBLIC_WIDE=232
export const PUBLIC_END=13
export const PUBLIC_DRAIN={left:-2520,right:-2430,offset:-105,half:33}
export const PUBLIC_POSTERN={x:-1640,half:15,offset:100,opening:37}
export const PUBLIC_TIMBER={x:-2740,offset:-122}
export const PUBLIC_SOCKET={x:-2548,offset:-105}
export const publicWidth=x=>143+(PUBLIC_WIDE-143)*Math.max(0,Math.min(1,(x+3660)/210,(-820-x)/370))
const box=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const PUBLIC_BLOCKS=Object.freeze([
  box(-3440,-3330,-208,-105,'wall'),
  box(-3320,-3210,68,178,'house'),
  box(-3080,-2860,-55,65,'house'),
  box(-2940,-2890,-200,-158,'wall'),
  box(-2780,-2660,15,143,'wall'),
  box(-2350,-2250,-195,-116,'wall'),
  box(-2160,-2090,52,137,'wall'),
  box(-2000,-1810,-95,74,'house'),
  box(-1880,-1830,166,215,'wall'),
  box(-1530,-1420,-178,-83,'wall'),
  box(-1360,-1200,42,160,'house'),
])
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export const PUBLIC_STOPS=Object.freeze([
  mark(-3510,0,'walk','Enter the broken city approach'),
  mark(-3260,-15,'fight','Clear the fallen houses',[
    ['bow',-3180,-155],['guard',-3290,-35],['tar',-3220,40],['rod',-3370,55],
  ]),
  mark(-2900,-116,'walk','Follow the sheltered lane behind the ruined house'),
  mark(PUBLIC_TIMBER.x,PUBLIC_TIMBER.offset,'use','Lift the fallen timber door'),
  mark(PUBLIC_SOCKET.x,PUBLIC_SOCKET.offset,'use','Lay the door across the broken drain'),
  mark(-2395,-105,'walk','Cross the door bridge'),
  mark(-2180,-25,'fight','Clear the drain landing',[
    ['bow',-2150,-154],['guard',-2210,-40],['net',-2110,10],
  ]),
  mark(-1910,123,'walk','Follow the lower passage behind the postern'),
  mark(-1690,100,'use','Lift the postern bar from its bracket'),
  mark(-1570,100,'walk','Pass the opened postern'),
  mark(-1390,-10,'fight','Clear the last courtyard',[
    ['bow',-1280,-107],['rod',-1370,-43],['tar',-1440,25],
  ]),
  mark(-1100,-35,'walk','Reach the inner winch'),
  mark(-841,0,'use','Turn the winch from inside'),
])
export const readPublicApproach=(raw,circuit=0)=>Number.isInteger(raw)&&raw>=0&&raw<PUBLIC_END?raw:
  Number.isInteger(circuit)&&circuit>0?12:0
export const publicPoint=(phase,yAt)=>{const p=PUBLIC_STOPS[phase];return {...p,y:yAt(p.x)+p.offset}}
export const publicCheckpoint=(phase,yAt)=>{
  if(!phase)return {x:-3630,y:yAt(-3630)}
  if(phase===12)return {x:-1100,y:yAt(-1100)-35}
  const p=publicPoint(phase-1,yAt);return {x:p.x,y:p.y}
}
export function publicBlocked(x,o,phase){
  if(PUBLIC_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  const d=PUBLIC_DRAIN
  if(x>=d.left&&x<=d.right)return phase<5||Math.abs(o-d.offset)>=d.half
  const g=PUBLIC_POSTERN
  if(Math.abs(x-g.x)<=g.half)return phase<9||Math.abs(o-g.offset)>=g.opening
  return false
}
