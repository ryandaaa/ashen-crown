import { WOOD_STAGES } from './woodFord.js'
import { WAREHOUSE_STAIR_EXIT } from './warehouseSluice.js'
import './style.css'
import { WoodsGame, interaction, objective } from './chapter.js'
import { woodBlocked } from './woods.js'
import {
  IronholdGame,
  IRONHOLD_STAGES,
  DIALOGUE,
  ironholdLocation,
  ironholdBlocked,
} from './ironhold.js'
import { scout } from './story.js'
import { RoadGame, courier, bell } from './road.js'
import { INTERLUDE_ID, InterludeGame } from './interlude.js'
import { crossing } from './travel.js'
import { loadArt, makeScene, spriteURL } from './scene.js'
import { blocked, span, river } from './world.js'
import { drawIcon } from './icons.js'
import { Soundtrack } from './audio.js'
import { CREDITS_TEXT, parseCredits } from './credits.js'
import { CampaignGame, readCampaignSave, nextCampaignSegment } from './campaign.js'
import { INTERLUDES } from './campaignData.js'
import { SLOT, chapterFromSave, chapterLabel, formatTime, readJourney, encodeBackup, decodeBackup } from './releaseSave.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#game'),
  menu = $('#menu'),
  credits = $('#credits'),
  audio = new Soundtrack()
const keys = new Set(),
  taps = new Set(),
  cursor = { x: null, y: null }
const isEast = (x, y) => x > river(y)
let passage = null, passageFrame = null
// Kael's grave marker lives in the woods but outlasts area changes and reloads.
let woodsMarker = false
let bakehouseRevisited = false
let swordLeft = false
let shutterClosed = false
let ironholdMeta = { stage: null, chainsCut: [], tasks: {} }
let interludes = []
let interludePending = false
let interludeTimer = 0
let creditsSeen = false
let journey = readJourney()
let runtimeSave = null
let persistentSave = true
let creditsFromMenu = false
let activeInterlude = null
let returnState = null
const dialogueQueue = []
let game = new RoadGame(),
  camera,
  scene,
  last = 0,
  elapsed = 0,
  accumulator = 0,
  messageUntil = 0
let muted = false,
  playing = false,
  stickX = 0,
  stickY = 0,
  hasPlayed = false
const actions = [
  ['attack', 'LMB', 'Sword combo', 'slash'],
  ['guard', 'RMB', 'Guard / parry', 'guard'],
  ['space', 'Space', 'Flash Step', 'dash'],
  ['q', 'Q', 'Thunder Cleave', 'thunder'],
  ['e', 'E', 'Chain Lightning', 'bolt'],
  ['r', 'R', 'Storm Dominion', 'storm'],
]
const buttons = {}
const press = (k) => {
  keys.add(k)
  taps.add(k)
}
const down = (k) => keys.has(k) || taps.has(k)
const resetInput = () => {
  keys.clear()
  taps.clear()
  cursor.x = cursor.y = null
  stickX = stickY = 0
  $('#joystick i').style.transform = ''
}
function sound() {
  if (!hasPlayed) {
    audio.start()
    hasPlayed = true
    audio.mute(muted)
  }
}
function toggleAudio() {
  muted = !muted
  audio.mute(muted)
  $('#waves').setAttribute('d', muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14')
  $('#audio').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
  try {
    localStorage.setItem('ashen-audio', muted ? 'off' : 'on')
  } catch {}
}
function syncAudio(overrides = {}) {
  const boss = game.enemies?.find((e) => e.boss || e.lockkeeper)
  audio.setContext({
    area: game.campaign
      ? game.data.memory
        ? 'bread'
        : game.data.style === 'ship'
          ? 'ironhold'
          : 'woods'
      : activeInterlude
        ? 'bread'
        : game.ironhold
          ? 'ironhold'
          : game.woods
            ? 'woods'
            : 'emberfall',
    interlude: activeInterlude || (game.campaign && game.memory) ? INTERLUDE_ID : null,
    stage: activeInterlude ? activeInterlude.stage : game.stage,
    boss: boss ? (boss.lockkeeper ? 'lockkeeper' : 'varric') : null,
    titleCard: !!($('#titlecard')?.open || (credits?.open && !creditsFromMenu)),
    menu: !!menu.open,
    ...overrides,
  })
}
function renderCredits() {
  const roll = $('#creditsRoll')
  if (!roll || roll.childElementCount) return
  for (const block of parseCredits(CREDITS_TEXT)) {
    const group = document.createElement('div')
    group.className = 'credits-block'
    for (let i = 0; i < block.lines.length; i++) {
      const line = block.lines[i]
      if (block.isTitle) {
        const title = document.createElement('h2')
        title.id = 'creditsTitle'
        title.textContent = line.text
        group.appendChild(title)
      } else {
        const hasDetailChild = line.level === 'item' && block.lines[i + 1]?.level === 'detail'
        const el = document.createElement('div')
        el.textContent = line.text
        el.className =
          line.level === 'detail' || (line.level === 'item' && !hasDetailChild)
            ? 'credits-detail'
            : line.level === 'item'
              ? 'credits-item'
              : block.lines.length === 1
                ? 'credits-line-solo'
                : 'credits-heading'
        group.appendChild(el)
      }
    }
    roll.appendChild(group)
  }
}
function openCredits({ fromMenu = false, onClose = null } = {}) {
  renderCredits()
  resetInput()
  playing = false
  creditsFromMenu = fromMenu
  if (fromMenu && menu.open) menu.close()
  const viewport = $('#creditsViewport')
  viewport.scrollTop = 0
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    if (credits.open) credits.close()
    const reopenMenu = creditsFromMenu
    creditsFromMenu = false
    if (reopenMenu) {
      menu.showModal()
      syncAudio({ menu: true, titleCard: false })
      return
    }
    if (onClose) onClose()
    syncAudio({ titleCard: false })
    hud()
    last = performance.now()
    playing = true
  }
  $('#creditsClose').onclick = (e) => {
    e.stopPropagation()
    close()
  }
  credits.onclick = () => close()
  credits.onkeydown = (e) => {
    if (e.code === 'KeyF' && !e.repeat) {
      e.preventDefault()
      close()
    }
  }
  credits.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  credits.showModal()
  syncAudio({ menu: fromMenu, titleCard: !fromMenu })
  viewport.focus()
}
function pause() {
  if (!playing) return
  playing = false
  resetInput()
  audio.mute(true)
  $('#restart').textContent = activeInterlude
    ? 'Restart interlude'
    : game.campaign
      ? 'Restart from checkpoint'
      : game.ironhold
        ? game.stage === 'complete'
          ? "Replay The Ferryman's Price"
          : 'Restart from checkpoint'
        : game.woods
          ? ['fallen', 'complete'].includes(game.stage)
            ? 'Replay duel'
            : 'Restart from checkpoint'
          : game.finished
            ? 'Replay The King’s Road'
            : 'Restart encounter'
  if (!activeInterlude && game.road && !game.finished)
    $('#restart').textContent = 'Restart from checkpoint'
  $('#playBread').textContent = interludes.includes(INTERLUDE_ID)
    ? 'Bread Before Midnight · Replay'
    : 'Bread Before Midnight'
  menu.showModal()
  syncAudio({ menu: true })
}
function resume() {
  menu.close()
  audio.mute(muted)
  syncAudio({ menu: false })
  last = performance.now()
  playing = true
}
function notify(msg) {
  $('#notice').textContent = msg
  messageUntil = elapsed + 2.1
}
function save(force = false) {
  if (activeInterlude) return
  if (passage && !force) return
  const { player: p, wave } = game
  const woodsStage = game.woods ? game.savedStage : game.woodsStage
  if (game.ironhold) {
    ironholdMeta = {
      stage: game.savedStage,
      chainsCut: [...game.chainsCut],
      tasks: game.savedTasks,
    }
  }
  const payload = {
    x: p.x,
    y: p.y,
    cleared: wave === 3,
    road: game.savedRoad,
    finished: game.finished,
    woodsStage,
    varric: game.stage === 'fallen' ? game.varric : undefined,
    markerPulled: woodsMarker,
    woods: game.woods,
    encounter: !!game.enemies.length || game.road === 'defend',
    journey,
  }
  if (game.ironhold) {
    payload.area = 'ironhold'
    payload.ironholdStage = game.savedStage
    payload.chainsCut = [...game.chainsCut]
    payload.ironholdTasks = game.savedTasks
    if(p.perch==='warehouse-loft') Object.assign(payload,WAREHOUSE_STAIR_EXIT)
  } else if (ironholdMeta.stage) {
    payload.ironholdStage = ironholdMeta.stage
    payload.chainsCut = [...ironholdMeta.chainsCut]
    if (ironholdMeta.tasks && Object.keys(ironholdMeta.tasks).length) {
      payload.ironholdTasks = ironholdMeta.tasks
    }
  }
  if (game.campaign) payload.campaign = game.checkpointState()
  if (interludes.length) payload.interludes = [...interludes]
  if (interludePending && !interludes.includes(INTERLUDE_ID)) payload.interludePending = true
  if (creditsSeen) payload.creditsSeen = true
  if (bakehouseRevisited || game.bakehouseRevisited) payload.bakehouseRevisited = true
  if (swordLeft || game.swordLeft) payload.swordLeft = true
  if (shutterClosed || game.shutterClosed) payload.shutterClosed = true
  runtimeSave = payload
  try {
    localStorage.setItem(SLOT, JSON.stringify(payload))
    persistentSave = true
  } catch { persistentSave = false }
}
function restore(incoming = undefined) {
  try {
    let data = incoming
    if (data === undefined) {
      try { data = JSON.parse(localStorage.getItem(SLOT)) }
      catch { persistentSave = false; data = null }
    }
    runtimeSave = data
    journey = readJourney(data?.journey)
    ironholdMeta = { stage: null, chainsCut: [], tasks: {} }
    const validStage = WOOD_STAGES.includes(data?.woodsStage)
    const validIronStage = IRONHOLD_STAGES.includes(data?.ironholdStage)
    const savedChains = Array.isArray(data?.chainsCut) ? data.chainsCut : []
    const savedTasks =
      data?.ironholdTasks && typeof data.ironholdTasks === 'object' ? data.ironholdTasks : {}
    woodsMarker = data?.markerPulled === true
    bakehouseRevisited = data?.bakehouseRevisited === true
    swordLeft = data?.swordLeft === true
    shutterClosed = data?.shutterClosed === true
    creditsSeen = data?.creditsSeen === true
    interludes = Array.isArray(data?.interludes)
      ? data.interludes.filter((v) => typeof v === 'string')
      : []
    interludePending = data?.interludePending === true && !interludes.includes(INTERLUDE_ID)
    if (validIronStage) {
      ironholdMeta = { stage: data.ironholdStage, chainsCut: savedChains, tasks: savedTasks }
    }
    const campaign = readCampaignSave(data?.campaign)
    if (campaign) {
      game = new CampaignGame(campaign)
      audio.woods = true
    } else if (data?.area === 'ironhold' && validIronStage) {
      game = new IronholdGame(data.ironholdStage, savedChains, {
        woodsStage: validStage ? data.woodsStage : 'complete',
        tasks: savedTasks,
      })
      if (data.encounter || (game.stage==='causeway'&&game.tollBarrierOpen)) {
        game.restoreWarehouseCheckpoint({x:data.x,y:data.y})
      } else if (
        Number.isFinite(data.x + data.y) &&
        !ironholdBlocked(data.x, data.y, game.gateOpen, game.taskState)
      ) {
        Object.assign(game.player, { x: data.x, y: data.y })
      }
      audio.woods = true
    } else if (data?.woods && validStage) {
      game = new WoodsGame(data.woodsStage, woodsMarker)
      scene.prepareClassic(game)
      if (
        data.woodsStage === 'fallen' &&
        Number.isFinite(data.varric?.x + data.varric?.y) &&
        !woodBlocked(data.varric.x, data.varric.y)
      )
        game.varric = data.varric
      if (!data.encounter && Number.isFinite(data.x + data.y) && !woodBlocked(data.x, data.y))
        Object.assign(game.player, { x: data.x, y: data.y })
      audio.woods = true
    } else if (data && Number.isFinite(data.x + data.y)) {
      const legacyStage = data.x > 295 ? 'bridge' : 'mira'
      game = new RoadGame(data.cleared ? 'orders' : (data.road ?? legacyStage))
      scene.prepareClassic(game)
      if (validStage) game.woodsStage = data.woodsStage
      game.finished = !!(data.cleared && data.finished)
      game.bakehouseRevisited = bakehouseRevisited
      game.swordLeft = swordLeft
      game.shutterClosed = shutterClosed
      if (!data.encounter && !game.blocked(data.x, data.y) && (game.open || !isEast(data.x, data.y))) {
        Object.assign(game.player, { x: data.x, y: data.y })
      }
    }
    if (incoming === undefined && persistentSave && localStorage.getItem('ashen-audio') === 'off' && !muted) toggleAudio()
    syncAudio()
  } catch {}
}
function resize() {
  let scale = Math.max(
    innerWidth / 1120,
    innerHeight / 760,
    Math.min(innerWidth / 940, innerHeight / 565),
  )
  canvas.width = Math.round(innerWidth / scale)
  canvas.height = Math.round(innerHeight / scale)
  if (scene) camera = passageFrame?.waiting
    ? scene.drawWaitingPassage(passageFrame, 0)
    : scene.draw(game, 0, true, passageFrame)
}
function changeArea(next) {
  game = next
  hitstop = 0
  dialogueQueue.length = 0
  audio.woods = !!game.woods || !!game.ironhold
  audio.battle(false)
  syncAudio()
  resetInput()
  scene.reset()
  camera = scene.draw(game, 0, true)
  hud()
  save(true)
}
function clearPassage() {
  passage = passageFrame = null
  scene?.cancelClassic()
  $('#passageStatus').hidden = true
}
function beginPassage(next, mode) {
  resetInput()
  const ready = scene.prepareDestination(next, mode)
  passage = crossing(game, next, matchMedia('(prefers-reduced-motion: reduce)').matches, { mode, ready })
  $('#hud').hidden = true
  audio.play(mode === 'road' ? 'dash' : 'oath')
  if (mode !== 'road') audio.play('dash')
}
function showTitleCard(text, onDone, opts = {}) {
  resetInput()
  playing = false
  const card = $('#titlecard')
  $('#titlecardText').textContent = text
  card.showModal()
  syncAudio({ titleCard: true })
  const close = () => {
    card.close()
    if (onDone) onDone()
    if (credits.open) return
    if (opts.showCreditsOnce && !creditsSeen) {
      creditsSeen = true
      save(true)
      hud()
      openCredits({ fromMenu: false })
      return
    }
    syncAudio({ titleCard: false })
    hud()
    last = performance.now()
    playing = true
  }
  $('#titlecardClose').onclick = close
  card.oncancel = (e) => {
    e.preventDefault()
    close()
  }
}
function startInterlude(id = INTERLUDE_ID) {
  if (id !== INTERLUDE_ID) return
  if (!activeInterlude) {
    returnState = { game, x: game.player.x, y: game.player.y }
  }
  clearPassage()
  interludeTimer = 0
  activeInterlude = new InterludeGame('kitchen')
  dialogueQueue.length = 0
  document.body.classList.add('interlude')
  audio.woods = true
  audio.battle(false)
  syncAudio()
  resetInput()
  $('#notice').textContent = ''
  messageUntil = 0
  camera = scene.draw(activeInterlude, 0, true)
  $('#hud').hidden = false
  hud()
  last = performance.now()
  playing = true
}
function finishInterlude() {
  if (!interludes.includes(INTERLUDE_ID)) interludes.push(INTERLUDE_ID)
  interludePending = false
  interludeTimer = 0
  const back = returnState
  activeInterlude = null
  returnState = null
  document.body.classList.remove('interlude')
  if (back?.game) {
    game = back.game
    game.player.x = back.x
    game.player.y = back.y
  }
  audio.woods = !!game.woods || !!game.ironhold
  audio.battle(false)
  syncAudio()
  resetInput()
  scene.reset()
  camera = scene.draw(game, 0, true)
  $('#notice').textContent = ''
  messageUntil = 0
  hud()
  save(true)
  last = performance.now()
  playing = true
}
function handleInterludeEvents(events) {
  for (const e of events) {
    if (e.type === 'chime') audio.play('bell')
    else if (e.type === 'spark') audio.play('spark')
    else if (e.type === 'spotted' || e.type === 'loafTaken') audio.play('click')
    else if (e.type === 'dialogue' && e.lines?.length) {
      showDialogue(e.lines, {
        allowCancel: false,
        finalLabel: 'Continue',
        onFinish: () => activeInterlude?.acknowledgeDialogue(e.tag),
      })
    } else if (e.type === 'interludeComplete') {
      finishInterlude()
      return true
    }
  }
  return false
}
function stepInterlude() {
  if (!activeInterlude) return
  const x = stickX + Number(down('d')) - Number(down('a'))
  const y = stickY + Number(down('s')) - Number(down('w'))
  const events = activeInterlude.step(1 / 60, {
    x,
    y,
    space: down('space'),
    f: keys.has('f'),
  })
  taps.clear()
  handleInterludeEvents(events)
}
function execute(action, data) {
  switch (action) {
    case 'enter': {
      if (interludePending && !interludes.includes(INTERLUDE_ID)) {
        startInterlude(INTERLUDE_ID)
        return
      }
      const woods = new WoodsGame(game.woodsStage, woodsMarker)
      // Re-enter through the gate even after unlocking later checkpoints.
      woods.player.x = -560
      beginPassage(woods, 'portal')
      break
    }
    case 'leave': {
      const east = new RoadGame('orders')
      east.finished = true
      east.wave = 3
      east.woodsStage = game.savedStage
      east.bakehouseRevisited = bakehouseRevisited
      east.swordLeft = swordLeft
      east.shutterClosed = shutterClosed
      east.player.x = 1185
      east.player.y = 0
      beginPassage(east, 'portal')
      break
    }
    case 'toIronhold': {
      if (!ironholdMeta.stage && !interludes.includes('west-gate-2')) {
        const memory = new CampaignGame({ chapter: 4, memory: 2, beat: 0 })
        showTitleCard(memory.segmentTitle, () => changeArea(memory))
        break
      }
      const stage = ironholdMeta.stage ?? 'causeway'
      const chains = ironholdMeta.chainsCut ?? []
      const iron = new IronholdGame(stage, chains, {
        woodsStage: game.woodsStage ?? 'complete',
        tasks: ironholdMeta.tasks ?? {},
      })
      if (stage === 'causeway'&&!iron.tollBarrierOpen) iron.player.x = -1988
      beginPassage(iron, 'road')
      break
    }
    case 'fromIronhold': {
      save()
      const east = new RoadGame('orders')
      east.finished = true
      east.wave = 3
      east.woodsStage = 'complete'
      east.bakehouseRevisited = bakehouseRevisited
      east.swordLeft = swordLeft
      east.shutterClosed = shutterClosed
      east.player.x = 1080
      east.player.y = -340
      beginPassage(east, 'road')
      break
    }
    case 'gripCrane':
      game.takeAction(action,data)
      notify('Hold Guard and walk the line to its cleat.')
      break
    case 'takeQuayCrank':
    case 'lowerGangplank':
    case 'releaseDockBridge':
      game.takeAction(action,data)
      audio.play('click')
      save()
      break
    case 'readWallName':
    case 'ferryIntro':
    case 'startChains':
    case 'cutChain':
      game.takeAction(action, data)
      if (action === 'startChains') {
        audio.play('quest')
        notify('Cut the three chains on the sea-lock')
        save()
      } else if (action === 'readWallName') {
        audio.play('click')
      }
      break
    case 'windLock':
      game.takeAction('windLock')
      audio.play('bell')
      audio.battle(true)
      syncAudio()
      notify("Ironhold's alarm is ringing.")
      save()
      break
    case 'boardBoat':
      dialogueQueue.length = 0
      game.takeAction('boardBoat')
      audio.battle(false)
      syncAudio()
      camera = scene.draw(game, 0, true)
      hud()
      save()
      showDialogue(DIALOGUE.boat, {
        finalLabel: 'Continue',
        allowCancel: false,
        onFinish: () => {
          notify('The storm answers.')
          showTitleCard(INTERLUDES[3].title, () => {
            game.takeAction('finishBoat')
            save()
            camera = scene.draw(game, 0, true)
            startCampaignFromFerry()
          })
        },
      })
      return
    case 'revisit':
      game.takeAction('revisit')
      bakehouseRevisited = true
      audio.play('click')
      break
    case 'leaveSword':
      game.takeAction('leaveSword')
      swordLeft = true
      audio.play('quest')
      notify('The door stays shut.')
      break
    case 'rescue':
    case 'bandage':
    case 'knock':
    case 'ring':
      game.takeAction(action)
      if (action === 'ring') {
        audio.battle(true)
        notify('Hold the ward. Get both villagers inside.')
      } else audio.play('quest')
      break
    case 'pullMarker':
      game.pullMarker()
      woodsMarker = true
      audio.play('quest')
      notify('Grave marker pulled up')
      break
    case 'awaken':
      game.awaken()
      audio.play('oath')
      notify('Oath restored · Lightning empowered')
      break
    case 'duel':
      game.challenge()
      audio.battle(true)
      syncAudio()
      audio.play('wave')
      break
    case 'reveal':
      game.stage = 'complete'
      syncAudio()
      audio.play('clear')
      notify('Varric’s signet acquired')
      break
  }
  save()
}
function showDialogue(lines, opts = {}) {
  if (!lines?.length) {
    if (opts.onFinish) opts.onFinish()
    return
  }
  resetInput()
  playing = false
  const dialog = $('#story')
  const art = $('#speakerArt')
  const sheets = {
    Kael: 'kael',
    Mira: 'mira',
    'Lord Varric': 'varric',
    Varric: 'varric',
    Odile: 'interlude_odile',
    Patrol: 'guard',
    'Watch sergeant': 'guard',
    Ferrywoman: 'ilse',
    'King Edrean': 'edrean',
    Ilse: 'ilse',
    'The Lockkeeper': 'lockkeeper',
    'Guard Sergeant': 'guard_sergeant',
    Loyalist: 'guard',
  }
  let i = 0
  function next() {
    if (i === lines.length) {
      dialog.close()
      if (opts.onFinish) opts.onFinish()
      else if (dialogueQueue.length) {
        const queued = dialogueQueue.shift()
        showDialogue(queued.lines, queued.opts)
        return
      }
      hud()
      if (!$('#titlecard').open) {
        last = performance.now()
        playing = true
      }
      return
    }
    const [speaker, line, picture] = lines[i++]
    $('#speaker').textContent = speaker
    if (picture) art.hidden = !scene.inset(art, picture)
    else {
      const sheet = sheets[speaker]
      art.hidden = !sheet || !scene.portrait(art, sheet)
    }
    $('#story p').textContent = line
    $('#next').textContent = i === lines.length ? opts.finalLabel || 'Close' : 'Continue'
    audio.play('click')
  }
  next()
  dialog.showModal()
  $('#next').onclick = next
  dialog.onkeydown = (e) => {
    if (e.code === 'KeyF' && !e.repeat) {
      e.preventDefault()
      next()
    }
  }
  dialog.oncancel = (e) => {
    if (opts.allowCancel === false) {
      e.preventDefault()
      return
    }
    last = performance.now()
    playing = true
  }
}
const canContinueFromFerry = () =>
  game.ironhold &&
  game.stage === 'complete' &&
  Math.hypot(game.player.x - 360, game.player.y - 192) < 155
function startCampaignFromFerry() {
  changeArea(new CampaignGame({ chapter: 4, memory: 3, beat: 0 }))
  notify(game.segmentTitle)
}
function campaignEvents(events) {
  for (const e of events) {
    if (e.type === 'notice') notify(e.text)
    if (e.type === 'watchBell') audio.play('bell')
    if (e.type === 'campaignCombat') {
      audio.battle(true)
      audio.play('wave')
    }
    if (e.type === 'checkpoint') {
      audio.battle(false)
      audio.play('quest')
      save()
    }
    if (e.type === 'campaignComplete') {
      if (game.memory === 2) {
        if (!interludes.includes('west-gate-2')) interludes.push('west-gate-2')
        save(true)
        const iron = new IronholdGame('causeway', [], {
          woodsStage: 'complete',
        })
        showTitleCard("Chapter III · The Ferryman's Price", () => changeArea(iron))
        return
      }
      const segment = nextCampaignSegment(game.checkpointState())
      if (segment) {
        const next = new CampaignGame(segment)
        showTitleCard(next.segmentTitle, () => changeArea(next))
      } else {
        showTitleCard('Ashen Crown', () => {
          creditsSeen = true
          journey.complete = true
          save(true)
          openCredits({ fromMenu: false })
        })
      }
      return
    }
  }
}
function campaignInteract() {
  const lines = game.speak()
  if (!lines) {
    if (!game.beat && !nextCampaignSegment(game.checkpointState()) && creditsSeen)
      openCredits({ fromMenu: false })
    else if (!game.beat) campaignEvents([{ type: 'campaignComplete' }])
    else campaignEvents(game.act())
    return
  }
  const current = game
  showDialogue(lines, {
    allowCancel: false,
    finalLabel: 'Continue',
    onFinish: () => {
      if (game !== current) return
      const events = []
      current.advance(events)
      campaignEvents(events)
    },
  })
}
function interact() {
  if (!playing || passage) return
  if (game.campaign) return campaignInteract()
  if (canContinueFromFerry()) return startCampaignFromFerry()
  if (activeInterlude) {
    if (!playing) return
    const events = []
    activeInterlude.interact(events)
    handleInterludeEvents(events)
    return
  }
  const script = interaction(game)
  if (!script || !playing || passage) return
  if (script.hold) return
  if (!script.lines) {
    execute(script.action, script.data)
    return
  }
  if (script.effect) scene.emit([script.effect])
  const labels = {
    enter: 'Enter the woods',
    bandage: 'Bind his wounds',
    knock: 'Step inside',
    leaveSword: 'Leave the sword',
    duel: 'Draw sword',
    awaken: 'Renew the oath',
    reveal: 'Take the signet',
    ferryIntro: 'Continue',
    startChains: 'Close',
    readWallName: 'Close',
  }
  showDialogue(script.lines, {
    finalLabel: labels[script.action] || 'Close',
    onFinish: () => {
      if (script.action) execute(script.action, script.data)
      if (script.finish && !game.finished) {
        game.finished = true
        if (!interludes.includes(INTERLUDE_ID)) {
          interludePending = true
          interludeTimer = 1.6
        }
        save()
        audio.play('clear')
        notify('The King’s Road complete')
      }
    },
  })
}
function installJourneyMenu() {
  const dialog = $('#journey')
  const status = $('#journeyStorage')
  const picker = $('#savePicker')
  let pending = null
  const clearPrompt = () => { pending = null; $('#saveConfirm').hidden = true }
  const back = () => {
    clearPrompt()
    dialog.close()
    menu.showModal()
    $('#journeyBtn').focus()
  }
  const refresh = () => {
    const chapter = chapterFromSave(runtimeSave)
    setText($('#journeyCheckpoint'), journey.complete ? 'Campaign complete · ' + chapterLabel(chapter) : chapterLabel(chapter))
    const active = journey.chapters[chapter]
    setText($('#journeyTime'), active > 0 ? 'Active play in this chapter: ' + formatTime(active) : 'Active play is recorded from this build onward.')
    setText(status, persistentSave ? '' : 'Browser storage is unavailable. Export a checkpoint before closing the game.')
    $('#exportSave').disabled = !runtimeSave
  }
  $('#journeyBtn').onclick = () => {
    save(true)
    menu.close()
    clearPrompt()
    refresh()
    dialog.showModal()
    $('#journeyBack').focus()
  }
  $('#journeyBack').onclick = back
  dialog.oncancel = (e) => { e.preventDefault(); back() }
  $('#saveCancel').onclick = () => { clearPrompt(); $('#chooseSave').focus() }
  const confirm = (action, prompt, label) => {
    pending = action
    setText($('#savePrompt'), prompt)
    setText($('#saveApply'), label)
    $('#saveConfirm').hidden = false
    $('#saveCancel').focus()
  }
  $('#exportSave').onclick = () => {
    try {
      const url = URL.createObjectURL(new Blob([encodeBackup(runtimeSave)], { type:'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'Ashen-Crown-checkpoint.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      setText(status, 'Checkpoint exported.')
    } catch (e) { setText(status, e.message) }
  }
  $('#chooseSave').onclick = () => { picker.value = ''; picker.click() }
  picker.onchange = async () => {
    const file = picker.files?.[0]
    if (!file || !dialog.open) return
    try {
      if (file.size > 65536) throw new Error('The save file exceeds 64 KB.')
      const data = decodeBackup(await file.text())
      if (dialog.open) confirm({ kind:'import', data }, 'Replace the current checkpoint with ' + chapterLabel(chapterFromSave(data)) + '?', 'Replace checkpoint')
    } catch (e) { setText(status, e.message) }
  }
  $('#newJourney').onclick = () => confirm({ kind:'restart' }, 'Start from Emberfall and replace the current checkpoint? Export it first if you want to return to it.', 'Start new journey')
  $('#saveApply').onclick = () => {
    if (!pending) return
    const action = pending
    clearPrompt()
    // A restored game owns its checkpoint; a playback interlude cannot keep the previous game alive.
    activeInterlude = null
    returnState = null
    interludeTimer = 0
    clearPassage()
    document.body.classList.remove('interlude')
    game = new RoadGame()
    restore(action.kind === 'import' ? action.data : null)
    changeArea(game)
    $('#hud').hidden = false
    dialog.close()
    resume()
    notify(action.kind === 'import' ? 'Checkpoint imported' : 'A new journey begins')
  }
}
function controls() {
  installJourneyMenu()
  $('#interact').onclick = interact
  $('#interact').onpointerdown = () => {
    if (activeInterlude || game.ironhold) keys.add('f')
  }
  $('#interact').onpointerup = () => keys.delete('f')
  $('#interact').onpointercancel = () => keys.delete('f')
  const portrait = $('#portrait canvas'),
    ctx = portrait.getContext('2d')
  const knight = new Image()
  knight.onload = () => ctx.drawImage(knight, 58, 34, 34, 34, 0, 0, 34, 34)
  knight.src = spriteURL('kael')
  for (const [k, label, name, icon] of actions) {
    const b = document.createElement('button')
    b.title = name + ' (' + label + ')'
    b.setAttribute('aria-label', name)
    b.innerHTML = '<canvas></canvas><em></em><b>' + label + '</b>'
    drawIcon(b.firstChild, icon)
    buttons[k] = b
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      cursor.x = cursor.y = null
      press(k)
    }
    b.onlostpointercapture = () => keys.delete(k)
    b.onclick = (e) => {
      if (e.detail === 0) taps.add(k)
    }
    $('#skills').appendChild(b)
  }
  const stick = $('#joystick')
  function moveStick(e) {
    const r = stick.getBoundingClientRect()
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2
    const m = Math.max(34, Math.hypot(dx, dy))
    stickX = dx / m
    stickY = dy / m
    stick.firstChild.style.transform = 'translate(' + stickX * 34 + 'px,' + stickY * 34 + 'px)'
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) moveStick(e)
  }
  stick.onlostpointercapture = () => {
    stickX = stickY = 0
    stick.firstChild.style.transform = ''
  }
  $('#audio').onclick = toggleAudio
  $('#pause').onclick = pause
  $('#resume').onclick = resume
  $('#creditsBtn').onclick = () => openCredits({ fromMenu: true })
  $('#playBread').onclick = () => {
    menu.close()
    audio.mute(muted)
    startInterlude(INTERLUDE_ID)
  }
  $('#restart').onclick = () => {
    if (game.campaign && !activeInterlude) {
      changeArea(new CampaignGame(game.checkpointState()))
      resume()
      return
    }
    if (activeInterlude) {
      activeInterlude = new InterludeGame('kitchen')
      dialogueQueue.length = 0
      resetInput()
      resume()
      return
    }
    clearPassage()
    $('#hud').hidden = false
    if (game.ironhold) {
      const replay =
        game.stage === 'complete'
          ? new IronholdGame('causeway', [], { woodsStage: game.woodsStage })
          : new IronholdGame(game.savedStage, [...game.chainsCut], {
              woodsStage: game.woodsStage,
              tasks: game.savedTasks,
            })
      changeArea(replay)
    } else if (game.woods)
      changeArea(
        new WoodsGame(
          game.stage === 'complete' || game.stage === 'fallen' ? 'awakened' : game.savedStage,
          woodsMarker,
        ),
      )
    else {
      const replay = new RoadGame(game.finished ? 'mira' : game.savedRoad)
      replay.woodsStage = game.woodsStage
      replay.bakehouseRevisited = bakehouseRevisited
      replay.swordLeft = swordLeft
      replay.shutterClosed = shutterClosed
      changeArea(replay)
    }
    resume()
    notify(game.ironhold ? 'Ironhold' : game.woods ? 'Whispering Woods' : 'Emberfall')
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (!playing) return
    if (e.code === 'Escape') {
      e.preventDefault()
      pause()
      return
    }
    if (passage) return
    if (e.code === 'KeyF') {
      keys.add('f')
      interact()
      return
    }
    if (e.code === 'KeyJ') {
      cursor.x = cursor.y = null
      press('attack')
      return
    }
    if (e.code === 'KeyK') {
      press('guard')
      return
    }
    if (e.code === 'KeyM') {
      toggleAudio()
      return
    }
    if (e.code === 'Space' && document.activeElement.matches('button:focus-visible')) return
    const k = keyName(e)
    if (['a', 's', 'd', 'w', 'q', 'e', 'r', 'shift', 'space'].includes(k)) {
      e.preventDefault()
      press(k)
    }
  })
  const keyName = (e) => ({ Space:'space', ArrowLeft:'a', ArrowUp:'w', ArrowRight:'d', ArrowDown:'s' })[e.code] || e.key.toLowerCase()
  window.onkeyup = (e) =>
    keys.delete(e.code === 'KeyJ' ? 'attack' : e.code === 'KeyK' ? 'guard' : keyName(e))
  window.addEventListener('pointerdown', sound, true)
  window.addEventListener('keydown', sound, true)
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointermove = (e) => {
    if (e.pointerType === 'mouse') {
      cursor.x = e.clientX
      cursor.y = e.clientY
    }
  }
  canvas.onpointerdown = (e) => {
    if (!playing || passage) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    canvas.onpointermove(e)
    if (e.button === 0 || e.button === 2) press(e.button === 2 ? 'guard' : 'attack')
  }
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') keys.delete(e.button === 2 ? 'guard' : 'attack')
  })
  canvas.onlostpointercapture = () => {
    keys.delete('guard')
    keys.delete('attack')
  }
  window.onblur = () => {
    resetInput()
    if (game.enemies.length) pause()
  }
  window.onresize = resize
  window.onpagehide = save
  document.onvisibilitychange = () => {
    if (document.hidden) {
      save()
      pause()
      audio.mute(true)
    } else if (!menu.open && !creditsFromMenu) audio.mute(muted)
  }
}
let hitstop = 0
function step() {
  if (hitstop > 0) {
    hitstop--
    return
  }
  let x = stickX + Number(down('d')) - Number(down('a')),
    y = stickY + Number(down('s')) - Number(down('w'))
  const p = game.player
  const active = (Math.abs(x) + Math.abs(y) > .075 || ['attack','guard','space','q','e','r','f'].some(down))
  if (active && !journey.complete) {
    const chapter = game.campaign ? game.chapter : game.ironhold ? 3 : game.woods ? 2 : 1
    if (!game.memory) journey.chapters[chapter] = (journey.chapters[chapter] || 0) + 1 / 60
  }
  // Assist horizontal crossings of the diagonal bridge without overriding manual steering.
  if (
    !game.campaign &&
    !game.woods &&
    !game.ironhold &&
    x &&
    Math.abs(y) < 0.22 &&
    Math.abs(p.x - 460) < 169 &&
    Math.abs(p.y - span(p.x)) < 97
  ) {
    y = Math.min(1, Math.max(-1, (span(p.x) - p.y) * 0.055 - x * 0.5))
  }
  const prevWinch = game.winchProgress ? { ...game.winchProgress } : null
  const aim = cursor.x !== null && (down('attack') || down('q') || down('r'))
  // Melee targets share the player's elevation; map the cursor back from the raised deck.
  const meleeLift = game.ironhold && down('attack') ? (game.perches?.find(q=>q.id===p.perch)?.elevation ?? 0) : 0
  const events = game.step(1 / 60, {
    x,
    y,
    aimX: aim ? camera.left + (cursor.x * canvas.width) / innerWidth : null,
    aimY: aim ? camera.top + (cursor.y * canvas.height) / innerHeight + 28 + meleeLift : null,
    attack: down('attack'),
    guard: down('guard'),
    space: down('space'),
    shift: down('shift'),
    q: down('q'),
    e: down('e'),
    r: down('r'),
    f: keys.has('f'),
  })
  if (prevWinch && game.winchProgress) {
    for (const [id, val] of Object.entries(game.winchProgress)) {
      if (val > (prevWinch[id] ?? 0) && !events.some((ev) => ev.type === 'winchDone' && ev.id === id)) {
        audio.play('winch')
        break
      }
    }
  }
  if (down('e') && !events.some((e) => e.type === 'bolt') && !game.cooldowns.e && taps.has('e'))
    notify(p.mana < 25 ? 'Not enough mana' : 'No enemies in range')
  for (const [k, cost] of [
    ['q', 20],
    ['r', 40],
  ])
    if (taps.has(k) && !game.cooldowns[k] && p.mana < cost) notify('Not enough mana')
  taps.clear()
  for (const e of events) {
    audio.play(e.type)
    if (e.type === 'eastwatchCombat' || e.type === 'eastwatchClear') {
      audio.battle(e.type === 'eastwatchCombat')
      audio.play(e.type === 'eastwatchCombat' ? 'wave' : 'clear')
      save()
    }
    if (e.type === 'raid' || e.type === 'captain') {
      audio.battle(true)
      audio.play('wave')
      notify(e.type === 'raid' ? 'Protect the courier' : 'Captain of the Watch')
      save()
    }
    if (e.type === 'rescued' || e.type === 'unseal') {
      audio.battle(false)
      audio.play('clear')
      save()
      notify(e.type === 'rescued' ? 'The courier is safe' : 'The bridge is open')
    }
    if (e.type === 'block') audio.play('parry')
    if (e.type === 'break') {
      audio.play('quest')
      notify('Shield broken')
    }
    if (e.type === 'residentSheltered') {
      audio.play('click')
      notify(e.count === 2 ? 'The last villager is inside.' : 'One villager reaches the bakehouse.')
    }
    if (e.type === 'chime') audio.play('bell')
    if (e.type === 'impact') audio.play('thunder')
    if (e.type === 'oathCut') audio.play('slash')
    if (e.type === 'wardReturn') audio.play('bolt')
    if (e.type === 'washBrace' || (e.type === 'washSplash' && e.hero)) audio.play('splash')
    if (e.type === 'enrage') {
      audio.play('wave')
      notify('Varric changes stance.')
    }
    if (e.type === 'patrol') {
      audio.battle(true)
      audio.play('wave')
      notify('The forest patrol')
    }
    if (e.type === 'secured' || e.type === 'victory') {
      audio.battle(false)
      audio.play('quest')
      save()
      notify(e.type === 'victory' ? 'Varric yields' : 'The shrine is clear')
    }
    if (e.type === 'parry') hitstop = 5
    if (e.type === 'spark' && e.amount === 1) hitstop = 2
    if (e.type === 'wave') {
      audio.battle(true)
      notify(e.amount === 1 ? 'Ambush!' : 'Reinforcements!')
    }
    if (e.type === 'respawn' || e.type === 'clear') {
      audio.battle(false)
      save()
      if (e.type === 'respawn') {
        scene.reset()
        camera = scene.draw(game, 0, true)
      }
      notify(
        e.type === 'clear'
          ? 'The road is clear'
          : game.woods
            ? 'Checkpoint restored'
            : 'Checkpoint restored',
      )
    }
    if (e.type === 'notice' || e.type === 'bark') notify(e.text)
    if (e.type === 'dialogue' && e.lines?.length) {
      dialogueQueue.push({ lines: e.lines })
    }
    if (e.type === 'chainCut') {
      if (e.count > 0) audio.play('splash')
      save()
    }
    if (e.type === 'checkpoint' || e.type === 'winchDone' || e.type === 'sluiceOpen') {
      audio.play('quest')
      save()
    }
    if (e.type === 'stage' && e.stage === 'ferry') save()
    if (e.type === 'metal' || e.type === 'conduct') audio.play('bolt')
    if (e.type === 'lockkeeperDown') {
      audio.battle(false)
      audio.play('clear')
    }
    if (e.type === 'parry' || e.type === 'sergeantParry') notify('Perfect parry')
  }
  syncAudio()
  scene.emit(events)
  if (game.campaign) campaignEvents(events)
  if (!$('#story').open && !$('#titlecard').open && dialogueQueue.length) {
    const queued = dialogueQueue.shift()
    showDialogue(queued.lines, queued.opts)
  }
}
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text
}
function hud() {
  if (activeInterlude) {
    document.body.classList.remove('campaign-unarmed')
    const prompt = activeInterlude.prompt()
    $('#interact').hidden = !prompt
    if (prompt) {
      setText(
        $('#interact'),
        (matchMedia('(pointer: coarse)').matches ? '' : 'F  ·  ') + prompt.name,
      )
    }
    setText($('#notice'), '')
    return
  }
  const p = game.player
  const unarmed = game.campaign && game.data.unarmed
  document.body.classList.toggle('campaign-unarmed', !!unarmed)
  setText($('#meters strong'), game.campaign && game.memory ? game.data.role : 'Kael Veyr')
  for (const key of ['hp', 'mana']) {
    const meter = $('#' + key)
    meter.firstChild.style.transform = 'scaleX(' + p[key] / 100 + ')'
    setText(meter.lastChild, Math.ceil(p[key]) + ' / 100')
  }
  for (const [k, b] of Object.entries(buttons)) {
    b.classList.toggle('active', keys.has(k))
    b.disabled = !!(
      game.campaign &&
      game.data.unarmed &&
      ['attack', 'q', 'e', 'r', 'space'].includes(k)
    )
    const cd = game.cooldowns[k]
    setText(b.children[1], cd > 0 ? String(Math.ceil(cd)) : '')
  }
  setText(
    $('#location span'),
    game.campaign
      ? game.location
      : game.ironhold
        ? ironholdLocation(game)
        : game.woods
          ? p.x > 605
            ? 'Oathkeeper’s Court'
            : 'Whispering Woods'
          : Math.abs(p.x - 460) < 142 && Math.abs(p.y - span(p.x)) < 63
            ? 'Ember Bridge'
            : isEast(p.x, p.y)
              ? 'Eastwatch'
              : 'Emberfall',
  )
  const [mission, target] = game.campaign ? game.objective() : objective(game)
  setText(
    $('#mission strong'),
    game.campaign
      ? game.segmentTitle
      : game.ironhold
        ? "The Ferryman's Price"
        : game.woods
          ? 'The Broken Oath'
          : 'The King’s Road',
  )
  setText($('#mission span'), mission)
  const boss = game.enemies.find((e) => e.boss || e.warden || e.lockkeeper || e.campaignBoss)
  $('#boss').hidden = !boss
  if (boss) {
    const title = boss.campaignBoss
      ? game.bossName
      : boss.lockkeeper
        ? 'The Lockkeeper'
        : boss.warden
          ? 'Captain of the Watch'
          : 'Lord Varric'
    setText($('#boss strong'), title)
    $('#boss').setAttribute('aria-label', title)
    $('#boss').setAttribute('aria-valuemax', boss.maxHp)
    $('#boss i').style.transform = 'scaleX(' + boss.hp / boss.maxHp + ')'
    $('#boss').classList.toggle('enraged', boss.lockkeeper ? boss.phase >= 3 : boss.hp <= boss.maxHp / 2)
    $('#boss').setAttribute('aria-valuenow', boss.hp)
  }
  const script = game.campaign
    ? game.prompt() ||
      (!game.beat
        ? {
            name:
              nextCampaignSegment(game.checkpointState()) || !creditsSeen
                ? 'Continue'
                : 'View credits',
          }
        : null)
    : canContinueFromFerry()
      ? { name: 'Continue the campaign' }
      : interaction(game)
  $('#interact').hidden = !script
  if (script)
    setText(
      $('#interact'),
      (matchMedia('(pointer: coarse)').matches ? '' : 'F  ·  ') +
        script.name +
        (script.plaque ? '  ·  ' + script.plaque : ''),
    )
  const marker = $('#marker')
  marker.hidden =
    target === scout ||
    !target ||
    !!script ||
    (game.enemies.length > 0 &&
      Math.abs(target.x - p.x) < canvas.width * 0.45 &&
      Math.abs(target.y - p.y) < canvas.height * 0.42)
  if (!marker.hidden) {
    const x = ((target.x - camera.left) / canvas.width) * innerWidth
    const lift = target === courier ? 47 : target === bell ? 127 : (game.ironhold ? (game.perches?.find(q=>q.id===target.perch)?.elevation ?? 0) : 0)
    const y = ((target.y - lift - camera.top) / canvas.height) * innerHeight
    marker.style.left = Math.max(24, Math.min(innerWidth - 26, x)) + 'px'
    marker.style.top = Math.max(110, Math.min(innerHeight - 65, y)) + 'px'
  }
  if (elapsed > messageUntil) setText($('#notice'), '')
}
function frame(now) {
  requestAnimationFrame(frame)
  if (!playing) {
    // Keep rendering active one-shot effects (such as the hilt knock) while a dialogue modal is open.
    if ($('#story').open && scene.hasEffects()) {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
      last = now
      camera = scene.draw(game, dt)
    }
    return
  }
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  elapsed += dt
  if (passage) {
    scene.stepDestination()
    const transition = passageFrame = passage(dt)
    $('#passageStatus').hidden = !transition.waiting
    if (transition.waiting) {
      camera = scene.drawWaitingPassage(transition, dt)
      return
    }
    if (game !== transition.game) {
      changeArea(transition.game)
      audio.play('bolt')
    }
    camera = scene.draw(game, dt, false, transition)
    if (transition.done) {
      clearPassage()
      resetInput()
      save()
      $('#hud').hidden = false
      notify(
        game.ironhold
          ? "The Ferryman's Price"
          : game.woods
            ? 'The Broken Oath'
            : 'Back across the pass',
      )
      hud()
    }
    return
  }
  if (activeInterlude) {
    accumulator += dt
    while (accumulator >= 1 / 60) {
      if (activeInterlude) stepInterlude()
      accumulator -= 1 / 60
    }
    if (activeInterlude) {
      camera = scene.draw(activeInterlude, dt)
      hud()
    }
    return
  }
  if (
    !game.campaign &&
    !game.woods &&
    !game.ironhold &&
    interludePending &&
    !interludes.includes(INTERLUDE_ID) &&
    interludeTimer > 0 &&
    !$('#story').open &&
    !$('#titlecard').open
  ) {
    interludeTimer -= dt
    if (interludeTimer <= 0) {
      startInterlude(INTERLUDE_ID)
      return
    }
  }
  accumulator += dt
  while (accumulator >= 1 / 60) {
    if (playing && !(game.ironhold && game.stage === 'boat')) step()
    accumulator -= 1 / 60
  }
  camera = scene.draw(game, dt)
  // The scene closes the cottage shutter while drawing. Keep that across area changes and reloads.
  if (game.shutterClosed && !shutterClosed) {
    shutterClosed = true
    save()
  }
  const layers = scene.narrative()
  if (canvas.dataset.narrative !== layers) canvas.dataset.narrative = layers
  const gStats = scene.groundStats()
  if (gStats) {
    const gb = String(gStats.bytes)
    if (canvas.dataset.groundBytes !== gb) canvas.dataset.groundBytes = gb
    const gt = `${gStats.nonEmpty}/${gStats.empty}/${gStats.totalSlots}`
    if (canvas.dataset.groundTiles !== gt) canvas.dataset.groundTiles = gt
  }
  hud()
}
async function init() {
  await loadArt()
  scene = makeScene(canvas)
  restore()
  resize()
  controls()
  hud()
  $('#loading').hidden = true
  $('#hud').hidden = false
  playing = true
  last = performance.now()
  setInterval(() => {
    if (playing && !game.enemies.length) save()
  }, 5000)
  requestAnimationFrame(frame)
}
init().catch((error) => {
  $('#loading').textContent = 'Unable to load the village. Reload to retry.'
  console.error(error)
})
