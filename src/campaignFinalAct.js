// The last three chapters close the old names, not a new branch of the story.
const n = (x, y, zone, kind, name, extra = {}) => ({
  x,
  y,
  zone,
  kind,
  name,
  ...extra,
})
const say = (speaker, ...str) => ({ lines: str.map((line) => [speaker, line]) })
const make = (title, place, sky, style, beats, legacy, extra = {}) => ({
  title,
  place,
  sky,
  style,
  beats,
  legacy,
  layout: 2,
  path: beats.map(({ x, y }) => [x, y]),
  ...extra,
})
export const MENDER_CAMPAIGN = make(
  'The Mender’s Street',
  'The ash quarter',
  'clear',
  'ash',
  [
    n(-815, 142, 'The tailor’s houses', 'use', 'Open the tailor’s empty shop'),
    n(-556, 93, 'The tailor’s houses', 'collect', 'Pocket the lining offcut', {
      item: 'cloth',
    }),
    n(
      -309,
      -66,
      'The servant alley',
      'clash',
      'Take the alley to the gate house',
      {
        squad: ['guard', 'net', 'hook'],
      },
    ),
    n(-65, -112, 'The servant alley', 'hold', 'Secure the winch passage', {
      seconds: 7,
      squad: ['tar', 'guard', 'rod'],
    }),
    n(
      182,
      -1,
      'The shutter row',
      'reach',
      'Follow the stitch marks on the shutters',
    ),
    n(
      417,
      96,
      'The shutter row',
      'use',
      'Clear the ash from the tailor’s ledger',
    ),
    n(684, 113, 'Cistern yard', 'collect', 'Take the brass grate key', {
      item: 'grate-key',
    }),
    n(904, -17, 'Cistern yard', 'deliver', 'Open the cistern’s return grate', {
      item: 'grate-key',
      text: 'Clean air comes up from the market stairs.',
    }),
    n(
      1129,
      -111,
      'Cistern yard',
      'clash',
      'Clear the return toward the winch house',
      {
        squad: ['guard', 'hook', 'tar'],
      },
    ),
    n(
      1399,
      -71,
      'Brask’s watch',
      'reach',
      'Take the old ledge around the watch house',
    ),
    n(
      1647,
      69,
      'Brask’s watch',
      'capstan',
      'Free the passage with the capstan',
    ),
    n(
      1927,
      136,
      'Brask’s watch',
      'talk',
      'Speak to Brask',
      say(
        'Brask',
        'Odile brought the bread cart back empty. It wasn’t empty when she left.',
        'Look at that offcut. The king’s men took the rest of your coat.',
      ),
    ),
    n(2149, 18, 'Market stairs', 'deliver', 'Leave the cloth by the winch', {
      item: 'cloth',
      text: 'Brask folds the cloth over the handle.',
    }),
    n(2380, -94, 'Market stairs', 'reach', 'Enter by the old market stair'),
  ],
  [0, 1, 2, 3, 4, 12, 13, 14],
)

export const MARKET_CAMPAIGN = make(
  'Under Northern Banners',
  'The occupied market',
  'clear',
  'market',
  [
    n(-1831, -82, 'Cloth market', 'sneak', 'Slip behind the cloth stalls'),
    n(-1592, 34, 'Cloth market', 'use', 'Lift the stall curtain'),
    n(-1337, 82, 'Oil stalls', 'sneak', 'Cross between the oil lamps'),
    n(-1113, -40, 'Oil stalls', 'use', 'Carry the covered oil lamp'),
    n(
      -885,
      -120,
      'Flower court',
      'sneak',
      'Wait for the lamplighter at the flower court',
    ),
    n(
      -651,
      -52,
      'Flower court',
      'collect',
      'Take the coin for the water seller',
      {
        item: 'market-coin',
      },
    ),
    n(-410, 75, 'Water court', 'deliver', 'Pay for a cup at the far screen', {
      item: 'market-coin',
      text: 'The seller sets out the cup without turning around.',
    }),
    n(812, 116, 'Water court', 'market-crossing', 'Cross the occupied water court'),
    n(
      1037,
      25,
      'Governor’s passage',
      'use',
      'Move the latch from the chain to the post',
    ),
    n(
      1261,
      -102,
      'Governor’s passage',
      'awnings',
      'Cross the lamplit passage beneath the awnings',
    ),
    n(1506, -119, 'Governor’s passage', 'collect', 'Take the original order', {
      item: 'seal',
    }),
    n(1760, 20, 'The upper stair', 'sneak', 'Reach the governor’s back stair'),
    n(
      1995,
      107,
      'The upper stair',
      'talk',
      'Show the seal to Lucan',
      say(
        'Lucan',
        'The man wearing your coat is Aled. He still holds the sword the way you taught him.',
        'See the chip in the seal? No copied order has it. Carry that one with you.',
      ),
    ),
    n(
      2226,
      29,
      'The upper stair',
      'reach',
      'Reach the inside of the west gate',
    ),
  ],
  [0, 1, 2, 3, 11, 12, 13, 14],
  { unarmed: true },
)

export const WEST_GATE_CAMPAIGN = make(
  'The West Gate',
  'The west gate of Aethermoor',
  'rain',
  'gate',
  [
    n(-841, 86, 'The inner winch', 'use', 'Turn the winch from inside'),
    n(-592, 102, 'The inner winch', 'brace-gate', 'Brace the west gate open', {
      squad: ['tar', 'rod', 'guard', 'hook'],
    }),
    n(
      -55,
      -22,
      'Guard passage',
      'west-passage',
      'Choose the route around the guardhouse',
    ),
    n(450, -119, 'Guard passage', 'portcullis', 'Raise the inside portcullis'),
    n(704, -50, 'Guard passage', 'clash', 'Keep the broken portcullis clear', {
      squad: ['guard', 'tar', 'rod'],
    }),
    n(
      961,
      70,
      'Old parade steps',
      'collect',
      'Lift Aled’s sword from the rack',
      {
        item: 'aled-sword',
      },
    ),
    n(
      1208,
      119,
      'Old parade steps',
      'reach',
      'Descend into the old muster yard',
    ),
    n(1443, 33, 'Muster yard', 'clash', 'Reach the man in your coat', {
      squad: ['guard', 'tar', 'net'],
      boss: 'Aled Fenn',
    }),
    n(
      1690,
      -107,
      'Muster yard',
      'talk',
      'Lower your sword for Aled',
      say(
        'Aled',
        'They locked me in the barracks. I thought you’d died because they wouldn’t let me find you.',
        'I wanted someone to answer for the west gate. He gave me your coat instead.',
      ),
    ),
    n(1938, -105, 'Muster yard', 'deliver', 'Leave Aled’s sword beside him', {
      item: 'aled-sword',
      text: 'The blade that never went home lies beside him.',
    }),
    n(
      2190,
      32,
      'The chapel landing',
      'reach',
      'Go past the empty chapel landing',
    ),
    n(
      2418,
      118,
      'The royal stair',
      'use',
      'Release the stair latch from inside',
    ),
    n(2669, 105, 'The royal stair', 'reach', 'Climb to the king’s door'),
    n(2933, -21, 'The king’s door', 'talk', 'Knock three times', {
      lines: [
        [
          'King Edrean',
          'I heard you this time. Put the order down where I can see it.',
        ],
        [
          'Kael',
          'I left the gate open. They’ll come up the steps to read it themselves.',
        ],
      ],
      final: true,
    }),
  ],
  [0, 1, 2, 8, 9, 10, 13, 14],
  { stormBeat: 1 },
)
