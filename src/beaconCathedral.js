// Chapter V and VI expand around signals and evidence, not repeated enemy waves.
const at = (x, y, zone, kind, name, extra = {}) => ({ x, y, zone, kind, name, ...extra })
const lines = (speaker, ...text) => ({ lines: text.map((s) => [speaker, s]) })
const define = (title, place, sky, style, beats, legacy) => ({
  title,
  place,
  sky,
  style,
  beats,
  layout: 2,
  legacy,
  path: beats.map(({ x, y }) => [x, y]),
})

export const BEACON_CAMPAIGN = define(
  'The Beacon Line',
  'The windward hills',
  'clear',
  'beacon',
  [
    at(-772, 150, 'Lower hill', 'use', 'Light the first signal'),
    at(-531, 12, 'Lower hill', 'clash', 'Cross the exposed saddle', {
      squad: ['guard', 'hook', 'guard'],
    }),
    at(-282, -111, 'Charcoal shelter', 'collect', 'Take the banked coals', { item: 'coals' }),
    at(-19, 21, 'Charcoal shelter', 'deliver', 'Light the lower beacon', {
      item: 'coals',
      text: 'The riders turn toward the smoke.',
    }),
    at(218, 107, 'Signal terraces', 'reach', 'Find the stone stairs below the fire line'),
    at(426, -5, 'Signal terraces', 'use', 'Recover the low mirror'),
    at(
      674,
      -121,
      'Signal terraces',
      'talk',
      'Read the runner’s shutter note',
      lines(
        'Kael',
        'Upper shutter closed three times. Lower shutter answered twice. Someone changed the signal.',
      ),
    ),
    at(927, -80, 'East descent', 'hold', 'Keep the draft gate open', {
      seconds: 8,
      squad: ['hook', 'tar', 'guard'],
    }),
    at(1207, 74, 'East descent', 'collect', 'Recover the runner’s signal slate', { item: 'slate' }),
    at(1466, 139, 'The wrong beacon', 'deliver', 'Match the marks on the shutter', {
      item: 'slate',
      text: 'The same hand marked all five strokes. One was painted over.',
    }),
    at(1690, 29, 'The wrong beacon', 'use', 'Turn the mirror away from the royal ships'),
    at(1954, -97, 'The wrong beacon', 'clash', 'Reach the shuttered beacon', {
      squad: ['tar', 'rod', 'guard'],
      boss: 'Crown Signalman',
    }),
    at(2201, -21, 'The high walk', 'reach', 'Walk the high wall toward Sabin'),
    at(
      2440,
      78,
      'The high walk',
      'talk',
      'Read the chalk with Sabin',
      lines(
        'Sabin',
        'Mira drew that mark over the vent. This one was lit for the ship, not the city.',
        'A rider swore he’d seen you at the king’s shoulder. I saw the man’s coat. Not his face.',
      ),
    ),
    at(2670, 4, 'The high walk', 'reach', 'Take the cathedral road'),
  ],
  [0, 1, 2, 3, 4, 13, 14, 15],
)

export const CATHEDRAL_CAMPAIGN = define(
  'Cathedral of Silence',
  'The silent cathedral',
  'indoors',
  'cathedral',
  [
    at(-724, 112, 'The outer nave', 'reach', 'Find the first stair beneath the nave'),
    at(-506, 52, 'The outer nave', 'use', 'Lift the fallen lamp'),
    at(-283, -69, 'The outer nave', 'hold', 'Keep the ossuary passage clear', {
      seconds: 7,
      squad: ['net', 'guard', 'tar'],
    }),
    at(-59, -111, 'The choir stair', 'reach', 'Follow the worn edge of the choir stair'),
    at(171, 18, 'The choir stair', 'relay', 'Carry the lamp beam to the door'),
    at(411, 109, 'Reliquary doors', 'collect', 'Take the loose brass plate', { item: 'plate' }),
    at(648, 57, 'Reliquary doors', 'deliver', 'Fit the plate to its empty hinge', {
      item: 'plate',
      text: 'The plate fits the hinge with the king’s initials, not the chapel doors.',
    }),
    at(884, -61, 'The burial gallery', 'clash', 'Pass the locked gallery', {
      squad: ['hook', 'guard', 'guard'],
    }),
    at(1155, -90, 'The burial gallery', 'reach', 'Follow the recesses to the vestry'),
    at(1398, -13, 'The vestry', 'collect', 'Take the signed order', { item: 'order' }),
    at(1653, 90, 'The vestry', 'clash', 'Cross the burial gallery', {
      squad: ['guard', 'hook', 'rod'],
      boss: 'Ossuary Keeper',
    }),
    at(
      1893,
      72,
      'The vestry',
      'talk',
      'Read Isidor’s note',
      lines(
        'Isidor’s note',
        'Read the date. The bodies were ordered while the city still had grain.',
        'The twelve names came later. The king’s family came first.',
      ),
    ),
    at(2150, -35, 'The vestry', 'use', 'Return the tags to their own drawers'),
    at(2394, -103, 'Service stair', 'reach', 'Leave by the service stair'),
  ],
  [0, 1, 2, 3, 10, 11, 13, 14],
)
