import { COUNTING_CAMPAIGN, FIELD_CAMPAIGN, NORTH_CAMPAIGN } from './campaignSecondAct.js'
import { MENDER_CAMPAIGN, MARKET_CAMPAIGN, WEST_GATE_CAMPAIGN } from './campaignFinalAct.js'
import { SHIP_CAMPAIGN } from './chapterFour.js'
import { BEACON_CAMPAIGN, CATHEDRAL_CAMPAIGN } from './beaconCathedral.js'

const talk = (name, speaker, ...lines) => ({
  kind: 'talk',
  name,
  lines: lines.map((line) => [speaker, line]),
})
const use = (name, text) => ({ kind: 'use', name, text })
const collect = (name, item) => ({ kind: 'collect', name, item })
const deliver = (name, item, text) => ({ kind: 'deliver', name, item, text })
const clash = (name, squad, boss = null) => ({
  kind: 'clash',
  name,
  squad,
  boss,
})
const hold = (name, seconds, squad) => ({ kind: 'hold', name, seconds, squad })
const reach = (name) => ({ kind: 'reach', name })
const sneak = (name) => ({ kind: 'sneak', name })
const scene = (title, place, sky, style, path, beats, extra = {}) => ({
  title,
  place,
  sky,
  style,
  path,
  beats,
  ...extra,
})

export const CAMPAIGN = {
  4: SHIP_CAMPAIGN,
  5: BEACON_CAMPAIGN,
  6: CATHEDRAL_CAMPAIGN,
  7: COUNTING_CAMPAIGN,
  8: FIELD_CAMPAIGN,
  9: NORTH_CAMPAIGN,
  10: MENDER_CAMPAIGN,
  11: MARKET_CAMPAIGN,
  12: WEST_GATE_CAMPAIGN,
}

const memory = (title, role, place, style, actions) =>
  scene(
    title,
    place,
    'indoors',
    style,
    [
      [-367, 58],
      [-180, -38],
      [16, 40],
      [196, -64],
      [382, 13],
    ],
    [
      sneak(actions[0]),
      use(actions[1], actions[2]),
      sneak(actions[3]),
      talk(actions[4], role, actions[5]),
      reach(actions[6]),
    ],
    { memory: true, role, unarmed: true },
  )

export const INTERLUDES = {
  2: memory('The River Door', 'Varric', 'Aethermoor · the river gate', 'market', [
    'Take the servants’ passage',
    'Lift the river latch',
    'Cold air fills the stair.',
    'Walk ahead of the cloaked family',
    'Check the empty landing',
    'No lantern on the return. I can find the steps in the dark.',
    'Return towards the gatehouse',
  ]),
  3: memory('The Third Lantern', 'Ilse', 'Aethermoor · the river mouth', 'ship', [
    'Walk the narrow jetty',
    'Tuck away the loose oar',
    'The oar stops knocking against the hull.',
    'Pass behind the freight',
    'Check the boat’s trim',
    'Sit low. No, not together. We’ll turn over that way.',
    'Push off beneath the three lanterns',
  ]),
  4: memory('A Slow Sounding', 'Danek', 'The royal ship · outbound', 'ship', [
    'Reach the lead line',
    'Let out another fathom',
    'The lead knocks twice against the hull.',
    'Cross behind the watch',
    'Check the course by hand',
    'Call it a shoal. They don’t know how deep the river is.',
    'Return to the helm',
  ]),
  5: memory('The Unlit Hill', 'Sabin', 'Aethermoor · lower beacon', 'beacon', [
    'Follow the sheltered wall',
    'Take the wick out of the lamp',
    'The oil keeps the shape of the wick.',
    'Pass below the watch',
    'Read the signal order',
    'The hills stay dark tonight.',
    'Carry the lamp down the hill',
  ]),
  6: memory('Two Lists', 'Isidor', 'Aethermoor · under the chapel', 'cathedral', [
    'Pass beneath the choir',
    'Set the second list apart',
    'The two sheets share no names.',
    'Cross the lower crypt',
    'Check the tag on the borrowed armour',
    'Write the name on the inside. Let it go into the ground with him.',
    'Put the candle out',
  ]),
  7: memory('Twelve Rings', 'Corvin', 'Aethermoor · the company kitchen', 'vault', [
    'Enter through the pantry',
    'Set the rings beside the bread',
    'The last ring is smaller than the others.',
    'Pass the closed barracks door',
    'Count the rings again',
    'Twelve. Leave the smallest one there.',
    'Take the treasury tally to the cart',
  ]),
  8: memory('The Lower Halyard', 'Hadda', 'Aethermoor · west tower', 'field', [
    'Take the inside stairs',
    'Free the halyard from its cleat',
    'The wet rope comes loose.',
    'Cross behind the parapet',
    'Wait for the bell',
    'Down at the first stroke. Keep the cloth off the mud.',
    'Fold the banner on the top step',
  ]),
  9: memory('In Good Faith', 'Mathis', 'Aethermoor · the northern camp', 'snow', [
    'Cross the outside lane',
    'Place the treaty on the table',
    'They put a stone over the seal.',
    'Wait away from the fire',
    'Read the condition aloud',
    'No fires in the city. Put that line above the one about my release.',
    'Walk back to the tent',
  ]),
  10: memory('The First Tooth', 'Brask', 'Aethermoor · the gate wheel', 'ash', [
    'Take the tool stair',
    'Put the grease pot down',
    'It slips between the floorboards and comes to rest.',
    'Pass the gate house window',
    'Hands on the winch',
    'First tooth always catches. Put your weight here.',
    'Open the gate',
  ]),
  11: memory('The Announcement', 'Lucan', 'Aethermoor · the market stair', 'market', [
    'Take the stair behind the stalls',
    'Unfold the surrender notice',
    'The paper tears where the fold got wet.',
    'Cross to the last dry step',
    'Read to the street',
    'The gates are open. Stay in your homes until the next bell.',
    'Fold the king’s original order',
  ]),
  12: memory('The Locked Barracks', 'Aled', 'Aethermoor · the barracks', 'gate', [
    'Cross the empty bunks',
    'Try the locked door',
    'Nobody touches the latch outside.',
    'Take the window ledge',
    'Look towards the west wall',
    'Commander? Answer me this time.',
    'Climb down to the street',
  ]),
  chapel: memory('Nobody Answered', 'Kael', 'Aethermoor · the chapel', 'cathedral', [
    'Cross the empty cloister',
    'Look for a light at the sill',
    'The glass stays dark.',
    'Climb to the chapel landing',
    'Knock with the hilt',
    'Your Majesty?',
    'Turn towards the west gate',
  ]),
}

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
