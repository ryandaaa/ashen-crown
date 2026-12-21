// The seaward beacon must be blanked before its reflector is moved.
// A cam on the physical lever turns the mirror through its old brass notch.
export const SIGNAL_SOURCE={x:2670,offset:0}
export const SIGNAL_SHUTTER={x:2740,offset:0}
export const SIGNAL_MIRROR={x:2835,offset:0}
export const SIGNAL_HANDLE={x:2780,from:-54,to:61}
export const SIGNAL_UPHILL={x:2985,offset:-72}
export const SIGNAL_SEA={x:2985,offset:83}
export const SIGNAL_STOPS=[
  {x:2470,offset:43,name:'Count the hinge marks below the vent'},
  {x:2710,offset:61,name:'Close the seaward shutter'},
  {x:2775,offset:54,name:'Loosen the retaining cord'},
  {x:SIGNAL_HANDLE.x,offset:SIGNAL_HANDLE.from,name:'Take the mirror lever'},
  {x:2961,offset:-48,name:'Open the uphill shutter'},
  {x:3190,offset:0,name:'Follow the uphill reflection'},
]
export const readSignal=(value,legacy)=>Number.isInteger(value)&&value>=0&&value<SIGNAL_STOPS.length?value:legacy>0?1:0
const world=(mark,yAt)=>({...mark,y:yAt(mark.x)+mark.offset})
export function signalPoint(phase,lever,yAt){
  if(phase===3&&lever.engaged)return world({x:SIGNAL_HANDLE.x,offset:SIGNAL_HANDLE.to,name:'Hold Guard and walk the lever to the uphill notch'},yAt)
  return world(SIGNAL_STOPS[phase],yAt)
}
export function signalCheckpoint(phase,yAt){
  const p=phase===4?{x:SIGNAL_HANDLE.x,offset:SIGNAL_HANDLE.to}:SIGNAL_STOPS[phase-1]
  return world(p,yAt)
}
export function makeSignalLever(){return {engaged:false,progress:0,startY:0}}
export function signalGrip(lever,player){lever.engaged=true;lever.progress=0;lever.startY=player.y}
export function stepSignalLever(lever,player,before,yAt,guard){
  if(!lever.engaged)return 'idle'
  const moved=Math.hypot(player.x-before.x,player.y-before.y)>0.15
  if(Math.abs(player.x-SIGNAL_HANDLE.x)>25||moved&&!guard){
    lever.engaged=false;lever.progress=0
    return 'released'
  }
  if(!guard)return 'idle'
  // Distance travelled along the guide turns the cam. No progress can be
  // made by standing with Guard, repeatedly tapping F, or sprinting away.
  const end=yAt(SIGNAL_HANDLE.x)+SIGNAL_HANDLE.to
  const distance=Math.max(1,end-lever.startY)
  lever.progress=Math.max(0,Math.min(1,(player.y-lever.startY)/distance))
  if(lever.progress>=.97)return 'locked'
  return 'moving'
}
export function signalBeam(phase,lever,yAt){
  const source=world(SIGNAL_SOURCE,yAt),shutter=world(SIGNAL_SHUTTER,yAt),mirror=world(SIGNAL_MIRROR,yAt)
  const progress=phase>3?1:phase===3?lever.progress:0
  const sea=world(SIGNAL_SEA,yAt),hill=world(SIGNAL_UPHILL,yAt)
  const reflected=progress===1?{x:hill.x,y:hill.y}:{x:sea.x,y:sea.y+(hill.y-sea.y)*progress}
  const closed=phase>=2&&phase<5
  return {source,shutter,mirror,sea,hill,reflected,progress,closed,
    segments:closed?[[source,shutter]]:[[source,mirror],[mirror,reflected]]}
}
