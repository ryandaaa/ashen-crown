import { OUTWORK_STAGES } from './outworks.js'
import { WOOD_STAGES } from './woodFord.js'
import { ROMAN, CAMPAIGN } from './campaignData.js'
import { readCampaignSave } from './campaign.js'
import { IRONHOLD_STAGES } from './ironhold.js'
import { CART_START, CART_STOP } from './customsReach.js'

export const SLOT = 'ashen-v1'
const SAVE_TYPE = 'ashen-crown'
const LEGACY = new Set([
  ...OUTWORK_STAGES,
  'mira',
  'rescue',
  'courier',
  'doors',
  'bandage',
  'knock',
  'bell',
  'defend',
  'bridge',
  'eastwatch-watch',
  'eastwatch-cart',
  'eastwatch-enter',
  'captain',
  'orders',
])
const WOODS = new Set(WOOD_STAGES)
const FLAG_KEYS = [
  'cleared',
  'finished',
  'markerPulled',
  'woods',
  'encounter',
  'creditsSeen',
  'bakehouseRevisited',
  'swordLeft',
  'shutterClosed',
  'interludePending',
]
const finiteAt = (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e5
export const formatTime = (seconds) => {
  const t = Math.max(0, Math.floor(Number(seconds) || 0))
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
}

export function chapterFromSave(data) {
  const late = readCampaignSave(data?.campaign)
  if (late) return late.memory === 2 ? 2 : late.memory === 3 ? 3 : late.chapter
  if (data?.area === 'ironhold' && IRONHOLD_STAGES.includes(data?.ironholdStage)) return 3
  if (data?.woods && WOODS.has(data.woodsStage)) return 2
  if (IRONHOLD_STAGES.includes(data?.ironholdStage)) return 3
  if (WOODS.has(data?.woodsStage)) return 2
  return 1
}

export function chapterLabel(n) {
  const early = {
    1: 'The King’s Road',
    2: 'The Broken Oath',
    3: 'The Ferryman’s Price',
  }
  return 'Chapter ' + ROMAN[n] + ' · ' + (early[n] || CAMPAIGN[n]?.title || '')
}

export function readJourney(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const chapters = {}
  for (let i = 1; i <= 12; i++) {
    const n = src.chapters?.[i]
    if (Number.isFinite(n) && n >= 0 && n < 1e7) chapters[i] = n
  }
  return { chapters, complete: src.complete === true }
}

export function encodeBackup(data) {
  const clean = sanitize(data)
  if (!clean) throw new Error('No valid checkpoint is available.')
  return JSON.stringify({ game: SAVE_TYPE, version: 1, save: clean }, null, 2) + '\n'
}

export function decodeBackup(text) {
  if (typeof text !== 'string' || text.length > 65536)
    throw new Error('The save file exceeds 64 KB.')
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (!raw || raw.game !== SAVE_TYPE || raw.version !== 1)
    throw new Error('This is not a supported Ashen Crown save.')
  const clean = sanitize(raw.save)
  if (!clean) throw new Error('The save does not contain a recognized checkpoint.')
  return clean
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const late = readCampaignSave(raw.campaign)
  if (raw.campaign != null && !late) return null
  if (raw.area === 'ironhold' && !IRONHOLD_STAGES.includes(raw.ironholdStage)) return null
  if (
    !late &&
    raw.area !== 'ironhold' &&
    !(raw.woods && WOODS.has(raw.woodsStage)) &&
    !(finiteAt(raw.x) && finiteAt(raw.y))
  )
    return null
  const out = {}
  for (const k of FLAG_KEYS) if (typeof raw[k] === 'boolean') out[k] = raw[k]
  if (finiteAt(raw.x) && finiteAt(raw.y)) Object.assign(out, { x: raw.x, y: raw.y })
  if (LEGACY.has(raw.road)) out.road = raw.road
  if (WOODS.has(raw.woodsStage)) out.woodsStage = raw.woodsStage
  if (IRONHOLD_STAGES.includes(raw.ironholdStage)) {
    out.ironholdStage = raw.ironholdStage
    if (raw.area === 'ironhold') out.area = 'ironhold'
    if (Array.isArray(raw.chainsCut))
      out.chainsCut = [
        ...new Set(raw.chainsCut.filter((v) => ['warehouse', 'crane', 'east'].includes(v))),
      ]
    if (
      raw.ironholdTasks &&
      typeof raw.ironholdTasks === 'object' &&
      !Array.isArray(raw.ironholdTasks)
    ) {
      const tasks = raw.ironholdTasks
      const ids = (v) =>
        Array.isArray(v)
          ? [
              ...new Set(
                v.filter((id) => typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id)),
              ),
            ].slice(0, 8)
          : []
      out.ironholdTasks = {
        tollWinches: ids(tasks.tollWinches),
        ...(Number.isInteger(tasks.customsPhase)&&tasks.customsPhase>=0&&tasks.customsPhase<=4?{customsPhase:tasks.customsPhase}:{}),
        ...(Number.isFinite(tasks.customsCartX)?{customsCartX:Math.max(CART_START.x,Math.min(CART_STOP.x,tasks.customsCartX))}:{}),
        ...(typeof tasks.customsBridge==='boolean'?{customsBridge:tasks.customsBridge}:{}),
        craneWinches: ids(tasks.craneWinches),
        ...(Number.isInteger(tasks.cranePhase)&&tasks.cranePhase>=0&&tasks.cranePhase<=3?{cranePhase:tasks.cranePhase}:{}),
        ...(typeof tasks.craneMetalUsed==='boolean'?{craneMetalUsed:tasks.craneMetalUsed}:{}),
        warehouseSluice: tasks.warehouseSluice === true,
        gangplankDown: tasks.gangplankDown === true,
        ...(typeof tasks.eastStoreCleared==='boolean'?{eastStoreCleared:tasks.eastStoreCleared}:{}),
        ...(typeof tasks.eastCrankTaken==='boolean'?{eastCrankTaken:tasks.eastCrankTaken}:{}),
        ...(Number.isInteger(tasks.eastPhase)&&tasks.eastPhase>=0&&tasks.eastPhase<=3?{eastPhase:tasks.eastPhase}:{}),
        ...(Array.isArray(tasks.warehouseLatches)?{warehouseLatches:ids(tasks.warehouseLatches).filter(id=>id==='inlet'||id==='loft')}:{}),
        ...(Number.isInteger(tasks.warehousePhase)&&tasks.warehousePhase>=0&&tasks.warehousePhase<=3?{warehousePhase:tasks.warehousePhase}:{}),
      }
    }
  }
  if (finiteAt(raw.varric?.x) && finiteAt(raw.varric?.y))
    out.varric = { x: raw.varric.x, y: raw.varric.y }
  if (Array.isArray(raw.interludes))
    out.interludes = [
      ...new Set(raw.interludes.filter((v) => v === 'bread' || v === 'west-gate-2')),
    ]
  if (late) out.campaign = late
  out.journey = readJourney(raw.journey)
  return out
}
