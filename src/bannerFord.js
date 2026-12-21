// Banner crossing: two real channels divided by a dry gravel bar.
export const FORD_CHANNELS=[
  {left:1650,right:1739,offset:76,half:32,force:55},
  {left:1930,right:2038,offset:-60,half:31,force:82},
]
export const FORD_NEAR={x:1896,offset:-60}
export const FORD_FAR={x:2082,offset:-60}
export const FORD_HADDA_END={x:2115,offset:-59}
export const FORD_STOPS=[
  {x:1618,offset:76,name:'Bring Hadda to the first shallows',action:'escort'},
  {x:1766,offset:76,name:'Lead Hadda across the first shallows',action:'escort'},
  {x:1872,offset:-60,name:'Bring Hadda to the guide rope',action:'escort'},
  {...FORD_NEAR,name:'Take the guide rope’s loose end',action:'use'},
  {x:2067,offset:-60,name:'Carry the rope across with Guard',action:'walk'},
  {...FORD_FAR,name:'Tie the rope to the far post',action:'use'},
  {x:2140,offset:-39,name:'Clear the bank while Hadda crosses',action:'shelter'},
  {x:2305,offset:0,name:'Bring Hadda to the rise',action:'escort'},
]
export const readFord=v=>Number.isInteger(v)&&v>=0&&v<FORD_STOPS.length?v:0
export const fordPoint=(mark,yAt)=>({...mark,y:yAt(mark.x)+mark.offset})
export function fordChannel(x){
  return FORD_CHANNELS.find(c=>x>=c.left&&x<=c.right)
}
export function fordBlocked(x,offset){
  const c=fordChannel(x)
  return !!c&&Math.abs(offset-c.offset)>=c.half
}
export function fordDrift(actor,phase,yAt,time,dt){
  const c=fordChannel(actor.x)
  if(!c||Math.abs(actor.y-yAt(actor.x)-c.offset)>c.half)return 0
  const tied=c===FORD_CHANNELS[1]&&phase>=6
  const brace=actor.guard?.18:actor.dash?.24:1
  return c.force*(.72+.28*Math.sin(time*2.7))*dt*brace*(tied?.2:1)
}
export function stepFordCarrier(hadda,player,target,dt,move,maxGap=142){
  const gap=Math.hypot(player.x-hadda.x,player.y-hadda.y)
  const dx=target.x-hadda.x,dy=target.y-hadda.y,d=Math.hypot(dx,dy)
  hadda.bannerLow=gap>maxGap
  hadda.moving=!hadda.bannerLow&&d>10
  if(hadda.moving){
    hadda.fx=dx/d
    hadda.fy=dy/d
    const step=Math.min(d,126*dt)
    move(hadda,hadda.fx*step,hadda.fy*step,8)
  }
  return d<=10
}
