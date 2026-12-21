// Authored game-space lanes for the Crimson Fields. Riders are timed moving
// hazards, not proximity damage or enemies the player has to farm.
export const FIELD_ENTRY = { x: -1772, offset: 106 }
export const FIELD_MIN = -1900
export const FIELD_BANKS = [
  { left: -1660, right: -1471, offset: 73, half: 10 },
  { left: -1195, right: -990, offset: -62, half: 11 },
]
export const FIELD_STOPS = [
  { x: -1674, offset: 109, name: 'Take the sunken wheel track' },
  { x: -1490, offset: 110, name: 'Follow the bank below the riders' },
  { x: -1374, offset: 99, name: 'Clear the broken axle', squad: [
    ['hook', -1391, 114], ['tar', -1344, 80], ['guard', -1313, 121],
  ] },
  { x: -1248, offset: 105, name: 'Reach the gap between the banks' },
  { x: -1210, offset: -101, name: 'Cross the ruts and take the upper ditch' },
  { x: -1090, offset: -103, name: 'Clear the upper ditch', squad: [
    ['net', -1119, -126], ['guard', -1062, -95], ['crossbow', -1022, -120],
  ] },
  { x: -918, offset: -91, name: 'Follow the ditch toward Hadda' },
  { x: -846, offset: 0, name: 'Leave the moving line behind' },
]
export const OPENING_CHARGES = [
  { id:'north', from:-885, to:-1770, offset:-29, half:19, delay:.44, period:5.4, speed:438 },
  { id:'south', from:-897, to:-1720, offset:32, half:19, delay:3.06, period:5.4, speed:416 },
]
export const CAPTAIN_CHARGES = [
  { id:'captain', from:2840, to:2374, offset:28, half:18, delay:.25, period:4.7, speed:408 },
]
export const CHARGE_WARNING = 1.04
export function fieldPoint(mark, yAt){
  return { ...mark, y: yAt(mark.x)+mark.offset }
}
export function fieldBlocked(x,offset){
  return FIELD_BANKS.some(bank=>x>=bank.left&&x<=bank.right&&Math.abs(offset-bank.offset)<=bank.half)
}
export const readField = value=>Number.isInteger(value)&&value>=0&&value<FIELD_STOPS.length?value:0
export function chargeFrame(lane,time){
  const t=time-lane.delay
  if(t<0)return null
  const cycle=Math.floor(t/lane.period),clock=t-cycle*lane.period
  if(clock<CHARGE_WARNING)return {kind:'warning',lane,cycle,clock}
  const at=lane.from-(clock-CHARGE_WARNING)*lane.speed
  if(at<lane.to)return null
  return {kind:'rider',lane,cycle,x:at,clock}
}
export function chargeContact(frame,prev,player,yAt){
  if(frame?.kind!=='rider'||player.invuln>0)return false
  const old=prev?.kind==='rider'&&prev.cycle===frame.cycle?prev.x:frame.x
  return player.x>=frame.x-28&&player.x<=old+25&&Math.abs(player.y-yAt(player.x)-frame.lane.offset)<=frame.lane.half
}
