export const CRANE_LINES = Object.freeze([
  { id: 'crane-west', x: 760, y: 410, endY: 265, name: 'Haul the west line to its cleat' },
  { id: 'crane-east', x: 1365, y: 445, endY: 575, name: 'Haul the east line to its cleat' },
])
export const CRANE_LANE = 28
export const craneCleat = w => ({ x:w.x, y:w.endY })
export const isCraneYard = p => p.x > 600 && p.x < 1490 && p.y > 140
const close = (p,w) => Math.hypot(p.x-w.x,(p.y-w.y)*1.55)<32
export function readCranePhase(raw, winches, complete){
  if(complete)return 3
  const max=winches.length===2?3:winches.length===1?2:1
  return Number.isInteger(raw)&&raw>=0?Math.min(max,raw):0
}
export function craneGrip(w, player){
  return !player.perch && close(player,w)
}
export function haulFrame(line, player, before, guard){
  const moved=Math.hypot(player.x-before.x,player.y-before.y)>.05
  const progress=Math.max(0,Math.min(1,(player.y-line.y)/(line.endY-line.y)))
  if(player.perch||Math.abs(player.x-line.x)>CRANE_LANE||
    (moved&&!guard)||((line.endY-line.y)*(player.y-line.y)<0&&Math.abs(player.y-line.y)>23))
    return { released:true, progress:0 }
  if(!guard)return {progress}
  return { progress, complete:close(player,craneCleat(line)) }
}
