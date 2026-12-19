import './style.css'
import { WoodsGame, interaction, objective } from './chapter.js'
import { woodBlocked } from './woods.js'
import { scout } from './story.js'
import { RoadGame, courier, bell } from './road.js'
import { crossing } from './travel.js'
import { loadArt, makeScene, spriteURL } from './scene.js'
import { blocked, span, river } from './world.js'
import { drawIcon } from './icons.js'
import { Soundtrack } from './audio.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#game'),
  menu = $('#menu'),
  audio = new Soundtrack()
const keys = new Set(),
  taps = new Set(),
  cursor = { x: null, y: null }
const isEast = (x, y) => x > river(y)
let passage = null
// Kael's grave marker lives in the woods but outlasts area changes and reloads.
let woodsMarker = false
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
function pause() {
  if (!playing) return
  playing = false
  resetInput()
  audio.mute(true)
  $('#restart').textContent = game.woods
    ? ['fallen', 'complete'].includes(game.stage)
      ? 'Replay duel'
      : 'Restart from checkpoint'
    : game.finished
      ? 'Replay The King’s Road'
      : 'Restart encounter'
  if (game.road && !game.finished) $('#restart').textContent = 'Restart from checkpoint'
  menu.showModal()
}
function resume() {
  menu.close()
  audio.mute(muted)
  last = performance.now()
  playing = true
}
function notify(msg) {
  $('#notice').textContent = msg
  messageUntil = elapsed + 2.1
}
function save() {
  const { player: p, wave } = game
  const woodsStage = game.woods ? game.savedStage : game.woodsStage
  try {
    localStorage.setItem(
      'ashen-v1',
      JSON.stringify({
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
      }),
    )
  } catch {}
}
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem('ashen-v1'))
    const validStage = ['trail', 'shrine', 'awakened', 'fallen', 'complete'].includes(data?.woodsStage)
    woodsMarker = data?.markerPulled === true
    if (data?.woods && validStage) {
      game = new WoodsGame(data.woodsStage, woodsMarker)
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
      if (validStage) game.woodsStage = data.woodsStage
      game.finished = !!(data.cleared && data.finished)
      if (!data.encounter && !game.blocked(data.x, data.y) && (game.open || !isEast(data.x, data.y))) {
        Object.assign(game.player, { x: data.x, y: data.y })
      }
    }
    if (localStorage.getItem('ashen-audio') === 'off') toggleAudio()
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
  if (scene) camera = scene.draw(game, 0, true)
}
function changeArea(next) {
  game = next
  hitstop = 0
  audio.woods = !!game.woods
  audio.battle(false)
  resetInput()
  scene.reset()
  camera = scene.draw(game, 0, true)
  hud()
  save()
}
function beginPassage(next) {
  resetInput()
  passage = crossing(game, next, matchMedia('(prefers-reduced-motion: reduce)').matches)
  $('#hud').hidden = true
  audio.play('oath')
  audio.play('dash')
}
function execute(action) {
  switch (action) {
    case 'enter':
      const woods = new WoodsGame(game.woodsStage, woodsMarker)
      // Re-enter through the gate even after unlocking later checkpoints.
      woods.player.x = -560
      beginPassage(woods)
      break
    case 'leave': {
      const east = new RoadGame('orders')
      east.finished = true
      east.wave = 3
      east.woodsStage = game.savedStage
      east.player.x = 1185
      east.player.y = 0
      beginPassage(east)
      break
    }
    case 'rescue':
    case 'bandage':
    case 'knock':
    case 'ring':
      game.takeAction(action)
      if (action === 'ring') {
        audio.battle(true)
        notify('Archers on the bridge · hold the circle')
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
      audio.play('wave')
      break
    case 'reveal':
      game.stage = 'complete'
      audio.play('clear')
      notify('Varric’s signet acquired')
      break
  }
  save()
}
function interact() {
  const script = interaction(game)
  if (!script || !playing || passage) return
  if (!script.lines) {
    execute(script.action)
    return
  }
  resetInput()
  playing = false
  if (script.effect) scene.emit([script.effect])
  const dialog = $('#story')
  const art = $('#speakerArt')
  const sheets = { Kael: 'kael', Mira: 'mira', 'Lord Varric': 'varric' }
  let i = 0
  function next() {
    if (i === script.lines.length) {
      dialog.close()
      if (script.action) execute(script.action)
      if (script.finish && !game.finished) {
        game.finished = true
        save()
        audio.play('clear')
        notify('The King’s Road complete')
      }
      hud()
      last = performance.now()
      playing = true
      return
    }
    const [speaker, line, picture] = script.lines[i++]
    $('#speaker').textContent = speaker
    if (picture) art.hidden = !scene.inset(art, picture)
    else {
      art.hidden = !sheets[speaker]
      if (!art.hidden) scene.portrait(art, sheets[speaker])
    }
    $('#story p').textContent = line
    const labels = {
      enter: 'Enter the woods',
      bandage: 'Bind his wounds',
      knock: 'Step inside',
      duel: 'Draw sword',
      awaken: 'Renew the oath',
      reveal: 'Take the signet',
    }
    $('#next').textContent = i === script.lines.length ? labels[script.action] || 'Close' : 'Continue'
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
  dialog.oncancel = () => {
    last = performance.now()
    playing = true
  }
}
function controls() {
  $('#interact').onclick = interact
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
  $('#restart').onclick = () => {
    passage = null
    $('#hud').hidden = false
    if (game.woods)
      changeArea(
        new WoodsGame(
          game.stage === 'complete' || game.stage === 'fallen' ? 'awakened' : game.savedStage,
          woodsMarker,
        ),
      )
    else {
      const replay = new RoadGame(game.finished ? 'mira' : game.savedRoad)
      replay.woodsStage = game.woodsStage
      changeArea(replay)
    }
    resume()
    notify(game.woods ? 'Whispering Woods' : 'Emberfall')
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
  const keyName = (e) => (e.code === 'Space' ? 'space' : e.key.toLowerCase())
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
    } else if (!menu.open) audio.mute(muted)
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
  // Assist horizontal crossings of the diagonal bridge without overriding manual steering.
  if (
    !game.woods &&
    x &&
    Math.abs(y) < 0.22 &&
    Math.abs(p.x - 460) < 169 &&
    Math.abs(p.y - span(p.x)) < 97
  ) {
    y = Math.min(1, Math.max(-1, (span(p.x) - p.y) * 0.055 - x * 0.5))
  }
  const aim = cursor.x !== null && (down('attack') || down('q') || down('r'))
  const events = game.step(1 / 60, {
    x,
    y,
    aimX: aim ? camera.left + (cursor.x * canvas.width) / innerWidth : null,
    aimY: aim ? camera.top + (cursor.y * canvas.height) / innerHeight + 28 : null,
    attack: down('attack'),
    guard: down('guard'),
    space: down('space'),
    shift: down('shift'),
    q: down('q'),
    e: down('e'),
    r: down('r'),
  })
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
    if (e.type === 'chime') audio.play('bell')
    if (e.type === 'impact') audio.play('thunder')
    if (e.type === 'enrage') {
      audio.play('wave')
      notify('Varric unleashes his fury')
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
    if (e.type === 'parry') notify('Perfect parry')
  }
  scene.emit(events)
}
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text
}
function hud() {
  const p = game.player
  for (const key of ['hp', 'mana']) {
    const meter = $('#' + key)
    meter.firstChild.style.transform = 'scaleX(' + p[key] / 100 + ')'
    setText(meter.lastChild, Math.ceil(p[key]) + ' / 100')
  }
  for (const [k, b] of Object.entries(buttons)) {
    b.classList.toggle('active', keys.has(k))
    const cd = game.cooldowns[k]
    setText(b.children[1], cd > 0 ? String(Math.ceil(cd)) : '')
  }
  setText(
    $('#location span'),
    game.woods
      ? p.x > 605
        ? 'Oathkeeper’s Court'
        : 'Whispering Woods'
      : Math.abs(p.x - 460) < 142 && Math.abs(p.y - span(p.x)) < 63
        ? 'Ember Bridge'
        : isEast(p.x, p.y)
          ? 'Eastwatch'
          : 'Emberfall',
  )
  const [mission, target] = objective(game)
  setText($('#mission strong'), game.woods ? 'The Broken Oath' : 'The King’s Road')
  setText($('#mission span'), mission)
  const boss = game.enemies.find((e) => e.boss || e.warden)
  $('#boss').hidden = !boss
  if (boss) {
    const title = boss.warden ? 'Captain of the Watch' : 'Lord Varric'
    setText($('#boss strong'), title)
    $('#boss').setAttribute('aria-label', title)
    $('#boss').setAttribute('aria-valuemax', boss.maxHp)
    $('#boss i').style.transform = 'scaleX(' + boss.hp / boss.maxHp + ')'
    $('#boss').classList.toggle('enraged', boss.hp <= boss.maxHp / 2)
    $('#boss').setAttribute('aria-valuenow', boss.hp)
  }
  const script = interaction(game)
  $('#interact').hidden = !script
  if (script)
    setText($('#interact'), (matchMedia('(pointer: coarse)').matches ? '' : 'F  ·  ') + script.name)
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
    const lift = target === courier ? 47 : target === bell ? 127 : 0
    const y = ((target.y - lift - camera.top) / canvas.height) * innerHeight
    marker.style.left = Math.max(24, Math.min(innerWidth - 26, x)) + 'px'
    marker.style.top = Math.max(110, Math.min(innerHeight - 65, y)) + 'px'
  }
  if (elapsed > messageUntil) setText($('#notice'), '')
}
function frame(now) {
  requestAnimationFrame(frame)
  if (!playing) return
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  elapsed += dt
  if (passage) {
    const transition = passage(dt)
    if (game !== transition.game) {
      changeArea(transition.game)
      audio.play('bolt')
    }
    camera = scene.draw(game, dt, false, transition)
    if (transition.done) {
      passage = null
      resetInput()
      $('#hud').hidden = false
      notify(game.woods ? 'The Broken Oath' : 'Back across the pass')
      hud()
    }
    return
  }
  accumulator += dt
  while (accumulator >= 1 / 60) {
    step()
    accumulator -= 1 / 60
  }
  camera = scene.draw(game, dt)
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
