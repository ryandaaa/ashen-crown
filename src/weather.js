// Sky/weather power multipliers from docs/WEATHER_POWER.md.
// Baseline reproduces the original Chapter 1-2 constants exactly.

export const WEATHER_RAMP_TIME = 8

export const SKIES = Object.freeze({
  clear: Object.freeze({
    qCooldownMult: 1.5,
    eCooldownMult: 1.5,
    rCooldownMult: 1.5,
    manaRegen: 4,
    boltTargets: 3,
    stormRadius: 140,
    stormCost: 40,
    eliteDamageMult: 1,
  }),
  baseline: Object.freeze({
    qCooldownMult: 1,
    eCooldownMult: 1,
    rCooldownMult: 1,
    manaRegen: 6,
    boltTargets: 4,
    stormRadius: 170,
    stormCost: 40,
    eliteDamageMult: 1,
  }),
  rain: Object.freeze({
    qCooldownMult: 0.8,
    eCooldownMult: 0.8,
    rCooldownMult: 0.8,
    manaRegen: 8,
    boltTargets: 5,
    stormRadius: 190,
    stormCost: 35,
    eliteDamageMult: 1.25,
  }),
  storm: Object.freeze({
    qCooldownMult: 0.5,
    eCooldownMult: 0.5,
    rCooldownMult: 0.5,
    manaRegen: 12,
    boltTargets: 6,
    stormRadius: 230,
    stormCost: 25,
    eliteDamageMult: 1.5,
  }),
  snow: Object.freeze({
    qCooldownMult: 1.3,
    eCooldownMult: 1.3,
    rCooldownMult: 1.3,
    manaRegen: 5,
    boltTargets: 4,
    stormRadius: 160,
    stormCost: 40,
    eliteDamageMult: 1,
  }),
  indoors: Object.freeze({
    qCooldownMult: 1,
    eCooldownMult: 2,
    rCooldownMult: 2,
    manaRegen: 4,
    boltTargets: 3,
    stormRadius: 120,
    stormCost: 40,
    eliteDamageMult: 1,
  }),
})

const FIELDS = Object.keys(SKIES.baseline)

export function isSky(name) {
  return typeof name === 'string' && Object.hasOwn(SKIES, name)
}

export function getWeather(sky = 'baseline') {
  return isSky(sky) ? SKIES[sky] : SKIES.baseline
}

export function lerpWeather(from, to, t) {
  if (t <= 0) return from
  if (t >= 1) return to
  const out = {}
  for (const key of FIELDS) out[key] = from[key] + (to[key] - from[key]) * t
  return out
}

export function cooldownMultiplier(weather, skill) {
  const w = typeof weather === 'string' ? getWeather(weather) : weather
  if (skill === 'q') return w.qCooldownMult
  if (skill === 'e') return w.eCooldownMult
  if (skill === 'r') return w.rCooldownMult
  return 1
}
