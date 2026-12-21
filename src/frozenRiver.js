// A frozen border crossing. The old stone causeway stays safe when the ice fails.
export const RIVER_LEFT = 2460
export const RIVER_RIGHT = 2660
export const ICE_OFFSET = -52
export const ICE_HALF = 29
export const STONE_HALF = 22
export const ICE_BREAK = 62
export const RIVER_STONES = [
  [RIVER_LEFT, 65],
  [2530, 84],
  [2600, 45],
  [RIVER_RIGHT, 78],
]
export function stoneOffset(x) {
  for(let i=1;i<RIVER_STONES.length;i++){
    const [a,o]=RIVER_STONES[i-1],[b,p]=RIVER_STONES[i]
    if(x<=b)return o+(p-o)*Math.max(0,Math.min(1,(x-a)/(b-a)))
  }
  return RIVER_STONES.at(-1)[1]
}
export const onRiver = x => x>=RIVER_LEFT&&x<=RIVER_RIGHT
export const onIce = (x,offset) => onRiver(x)&&Math.abs(offset-ICE_OFFSET)<ICE_HALF
export function riverBlocked(x,offset,broken){
  return onRiver(x)&&!(Math.abs(offset-stoneOffset(x))<STONE_HALF||(!broken&&onIce(x,offset)))
}
export const readRiver = phase => Number.isInteger(phase)&&phase>=0&&phase<10?phase:0
const point=(x,offset,name,action='walk')=>({x,offset,name,action})
const west=point(2188,8,'Clear the treaty’s western bank','fight')
const northBank=point(2410,ICE_OFFSET,'Guard across the ice or follow the stones','choose')
const southBank=point(2410,65,'Guard across the ice or follow the stones','choose')
const safeBank=point(2378,30,'Return to the stone causeway')
export const RIVER_POINTS = [
  west,
  northBank,
  point(2710,ICE_OFFSET,'Keep Guard held across the thin ice'),
  point(2470,stoneOffset(2470),'Enter the old stone causeway'),
  point(2530,84,'Follow the raised stones'),
  point(2600,45,'Follow the bend in the stones'),
  point(2660,78,'Follow the last raised stones'),
  point(2710,78,'Leave the causeway on the far bank'),
  point(2850,0,'Clear the eastern boundary post','fight'),
  point(3180,0,'Reach the river office road'),
]
export function riverPoint(phase,player,broken,yAt){
  let p=RIVER_POINTS[phase]
  if(phase===1)p=broken||player.y-yAt(player.x)>30?southBank:northBank
  return {...p,y:yAt(p.x)+p.offset}
}
export function riverCheckpoint(phase,broken,yAt){
  const p=phase===1?(broken?safeBank:west):phase===2?northBank:phase===3?southBank:
    phase===8?point(2710,0,'Far bank'):RIVER_POINTS[phase-1]
  return {x:p.x,y:yAt(p.x)+p.offset}
}
// Stress comes from metres travelled on thin ice, not time. Guard spreads the
// load by forcing a slow, deliberate gait. Sprint/Flash Step concentrate it.
export function iceStress(stress,previous,player,yAt,guard,dashing,sprinting){
  if(!onIce(player.x,player.y-yAt(player.x))&&!onIce(previous.x,previous.y-yAt(previous.x)))return stress
  const travelled=Math.hypot(player.x-previous.x,player.y-previous.y)
  return Math.min(ICE_BREAK,stress+travelled*(dashing?2.4:sprinting?1.6:guard?0:0.85))
}
