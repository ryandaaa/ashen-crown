import { STAIR_WEIGHTS, stairPoint } from '../src/stairBalance.js'
import { CampaignGame, nextCampaignSegment, pathY } from '../src/campaign.js'
import { pathToFileURL } from 'node:url'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const between = (a, b) => Math.max(-1, Math.min(1, (b - a) / 34))
export function runCampaign(seed = { chapter: 4, memory: 2, beat: 0 }) {
  const segments = []
  let state = seed
  for (let index = 0; state; index++) {
    const game = new CampaignGame(state)
    let ticks = 0,
      deaths = 0,
      bound = 0,
      last = -1
    for (; game.beat && ticks < 60 * 360; ticks++) {
      const p = game.player,
        pick=game.stairStop&&game.stair.phase===1&&game.stair.carry<0
          ? STAIR_WEIGHTS[(game.stair.mask&1)?1:0] : null,
        t = pick ? stairPoint(pick,x=>pathY(game.data.path,x)) : game.sled ? game.objective()[1] : game.target
      if (game.index !== last) {
        bound = 0
        last = game.index
      }
      bound++
      if (bound > 60 * 110)
        throw Error(
          game.segmentTitle +
            ': ' +
            game.objective()[0] +
            ' stuck for ' +
            Math.round(bound / 60) +
            's; player=' +
            JSON.stringify({ x: p.x, y: p.y, t, enemy: game.enemies.map((e) => [e.x, e.y, e.hp]) }),
        )
      if (game.prompt()&&(!game.stairStop||dist(p,t)<21)) {
        if (game.speak()) game.advance([])
        else game.act()
        continue
      }
      const e = game.carriedLamp || (game.riverStop && game.river>0&&game.river<8) ? null : game.enemies.reduce(
        (best, one) => (!best || dist(p, one) < dist(p, best) ? one : best),
        null,
      )
      let go = t
      if (e && game.beat.kind === 'hold' && game.held < game.beat.seconds && dist(p, t) > 45) go = t
      else if (e) {
        go = { x: e.x + (e.tarshield ? 22 : 0), y: e.y }
      }
      // Follow the authored centre line around corners, then move away from its edge to interact.
      if (!e && !['north-pass','west-passage','portcullis','ossuary','market-crossing','cistern','frozen-river','draft-pass','signal-optic','field-line','banner-ford','stair-balance','royal-stair'].includes(game.beat.kind) && Math.abs(p.x - go.x) > 95) {
        const x = p.x + Math.sign(go.x - p.x) * 56
        go = { x, y: pathY(game.data.path, x) }
      }
      const guard = !!game.fordStop || game.fieldStop&&game.field===4 || !!game.opticStop || !!game.draftStop || game.riverStop && game.river===2 || game.carriedLamp || ['ember', 'vault-floor', 'rolling-cargo', 'portcullis'].includes(game.beat.kind) || game.data.unarmed || (ticks % 24 < 11 && !!e)
      const dx = go.x - p.x,
        dy = go.y - p.y
      const input = {
        x: between(p.x, go.x),
        y: between(p.y, go.y),
        guard,
        attack: !!e || game.cisternStop?.action==='cut',
        aimX: e?.x ?? (game.cisternStop?.action==='cut'?t.x:undefined),
        aimY: e?.y ?? (game.cisternStop?.action==='cut'?t.y:undefined),
        q: (!!e || game.beat.kind === 'conductor') && ticks % 9 === 0,
        e: !!e && ticks % 11 === 0,
        r: !!e && ticks % 13 === 0,
      }
      if (e) {
        if (Math.abs(dx) < 26) input.x = 0
        if (Math.abs(dy) < 21) input.y = 0
      }
      const events = game.step(1 / 60, input)
      deaths += events.filter((e) => e.type === 'respawn').length
    }
    if (game.beat) throw Error(game.segmentTitle + ': did not complete')
    const row = {
      segment: game.segmentTitle,
      chapter: game.chapter,
      memory: game.memory,
      seconds: Number((ticks / 60).toFixed(1)),
      deaths,
    }
    segments.push(row)
    state = nextCampaignSegment(game.checkpointState())
    if (index >= 30) throw Error('Campaign transition loop.')
  }
  return segments
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const segments = runCampaign()
  console.log('Simulation with direct engine input; not human playtime.')
  console.table(segments)
}
