// The approach to the empty northern stores is a real snowbound yard.
// Loading ice is solid, not the fragile river shelf. Walking builds a
// short glide; Guard plants Kael's feet, and a packed snow edge arrests it.
export const GRANARY_MIN=-4400
export const GRANARY_WIDE=246
export const GRANARY_END=13
export const GRANARY_GATE={x:-1950,half:12,gap:56,opening:35,opens:11}
export const GRANARY_ICE={left:-2900,right:-2190,half:180}
export const granaryWidth=x=>111+(GRANARY_WIDE-111)*Math.max(0,Math.min(1,(x+4370)/180,(-1470-x)/270))
const box=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const GRANARY_BLOCKS=Object.freeze([
  box(-4100,-4035,-233,-187,'sacks'),
  box(-3920,-3845,90,180,'wall'),
  box(-3720,-3260,-77,82,'granary'),
  box(-3600,-3530,-239,-194,'sacks'),
  box(-3470,-3390,183,235,'sacks'),
  box(-3160,-3080,-86,35,'wall'),
  box(-2815,-2700,-246,-48,'pier'),
  box(-2500,-2390,45,246,'pier'),
  box(-2260,-2210,-240,-180,'sacks'),
  box(-2080,-2010,-164,-69,'wall'),
])
export function granaryBlocked(x,o,phase){
  if(GRANARY_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  const g=GRANARY_GATE
  return Math.abs(x-g.x)<=g.half&&(phase<g.opens||Math.abs(o-g.gap)>=g.opening)
}
export const onGranaryIce=(x,o)=>x>=GRANARY_ICE.left&&x<=GRANARY_ICE.right&&Math.abs(o)<GRANARY_ICE.half
export const newGranaryGlide=()=>({x:0,y:0})
export function stepGranaryGlide(v,p,before,input,dt,yAt,move){
  if(dt<=0||!onGranaryIce(p.x,p.y-yAt(p.x))||input.guard||p.guard||p.dash>0){
    v.x=v.y=0
    return 0
  }
  const moving=Math.hypot(input.x||0,input.y||0)>.05
  if(moving){
    const dx=(p.x-before.x)/dt,dy=(p.y-before.y)/dt
    const limit=Math.min(1,118/Math.max(1,Math.hypot(dx,dy)))
    const blend=1-Math.exp(-6*dt)
    v.x+=(dx*limit-v.x)*blend
    v.y+=(dy*limit-v.y)*blend
  }else{
    const decay=Math.exp(-2.8*dt)
    v.x*=decay;v.y*=decay
  }
  const dx=v.x*dt,dy=v.y*dt
  if(Math.hypot(dx,dy)<.035){v.x=v.y=0;return 0}
  const x=p.x,y=p.y,d=move(p,dx,dy,5)
  if(Math.abs(p.x-x-dx)>.08)v.x=0
  if(Math.abs(p.y-y-dy)>.08)v.y=0
  if(!onGranaryIce(p.x,p.y-yAt(p.x)))v.x=v.y=0
  return d
}
export function readGranary(raw){
  let phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<GRANARY_END?raw.phase:0
  let lane=raw?.lane===1||raw?.lane===-1?raw.lane:0
  if(phase>=3&&!lane)phase=2
  if(phase<3)lane=0
  return {phase,lane}
}
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export const granarySide=(p,yAt)=>p.y>yAt(p.x)?1:-1
export function granaryMark(state,side=-1){
  const lane=state.lane||side
  return [
    mark(-4170,0,'walk','Enter the abandoned grain settlement'),
    mark(-4000,0,'fight','Clear the snowbound store entrance',[
      ['bow',-3938,-125],['guard',-3960,35],['rod',-4020,-48],
    ]),
    mark(-3800,side*150,'choose','Choose the granary wall or the loading lane'),
    mark(-3490,lane*144,'fight',lane<0?'Clear the upper granary walk':'Clear the loading-yard pickets',lane<0?
      [['bow',-3370,-152],['rod',-3480,-130],['guard',-3590,-158]]:
      [['tar',-3470,145],['net',-3390,148],['hook',-3570,158]]),
    mark(-3200,lane*150,'walk','Pass the end of the empty granary'),
    mark(-2945,120,'walk','Reach the glazed loading yard'),
    mark(-2660,120,'ice','Cross the southern ice strip · Guard to brake'),
    mark(-2580,-126,'ice','Turn between the stone piers'),
    mark(-2265,-126,'ice','Cross the northern ice strip · Guard to brake'),
    mark(-2150,25,'fight','Clear the far loading court',[
      ['bow',-2055,105],['tar',-2130,-2],['guard',-2215,106],
    ]),
    mark(-1997,56,'use','Lift the loading gate bar'),
    mark(-1885,56,'walk','Pass through the loading gate'),
    mark(-1440,0,'collect','Lift a sack of flour'),
  ][state.phase]
}
export function granaryPoint(state,side,yAt){
  const m=granaryMark(state,side)
  return {...m,y:yAt(m.x)+m.offset}
}
export function granaryCheckpoint(state,yAt){
  if(!state.phase)return{x:-4280,y:yAt(-4280)}
  const p=granaryPoint({...state,phase:state.phase-1},state.lane||-1,yAt)
  return{x:p.x,y:p.y}
}
