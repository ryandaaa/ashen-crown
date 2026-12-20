// Each action changes a part of its space: ledger, standard, treaty.
const n = (x, y, zone, kind, name, extra = {}) => ({ x, y, zone, kind, name, ...extra })
const speech = (speaker, ...str) => ({ lines: str.map((line) => [speaker, line]) })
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

export const COUNTING_CAMPAIGN = make(
  'The Counting House',
  'The royal counting house',
  'clear',
  'vault',
  [
    n(-840, -105, 'Upper counting floor', 'collect', 'Take the pay ledger', { item: 'ledger' }),
    n(-600, -57, 'Upper counting floor', 'clash', 'Get past the upper vault', {
      squad: ['tar', 'rod', 'guard'],
    }),
    n(-381, 66, 'Broken stair', 'use', 'Drop the broken stair rail'),
    n(-154, 121, 'Broken stair', 'hold', 'Keep the lift landing clear', {
      seconds: 8,
      squad: ['hook', 'guard', 'net'],
    }),
    n(84, 18, 'Coin chutes', 'reach', 'Go down the coin chute’s side stairs'),
    n(303, -96, 'Coin chutes', 'collect', 'Take the spare lift pin', { item: 'pin' }),
    n(517, -39, 'Coin chutes', 'deliver', 'Release the jammed counterweight', {
      item: 'pin',
      text: 'Loose coins run to the lower floor. The beam rises.',
    }),
    n(753, 40, 'Vault row', 'vault-floor', 'Cross the hinged floor one vault at a time'),
    n(967, 122, 'Vault row', 'use', 'Brace the floor over the gold chute', {
      text: 'The braced floor stops shifting under your feet.',
    }),
    n(1205, 48, 'Vault row', 'clash', 'Open a passage through the lower guard', {
      squad: ['tar', 'hook', 'guard', 'net'],
    }),
    n(1450, -89, 'Payroll furnace', 'reach', 'Reach the furnace before the upper floor settles'),
    n(1691, -120, 'Payroll furnace', 'use', 'Set the iron register against the door'),
    n(1940, 9, 'Payroll furnace', 'clash', 'Pass the paymaster’s escort', {
      squad: ['tar', 'rod', 'guard'],
      boss: 'Company Pay Guard',
    }),
    n(
      2164,
      104,
      'The lower ledger',
      'talk',
      'Speak to Corvin',
      speech(
        'Corvin',
        'Those last pages are for companies, not widows. He’s buying the city back.',
        'I hired Mira before the siege. She knew which houses could keep a secret.',
      ),
    ),
    n(2380, 25, 'The lower ledger', 'deliver', 'Carry the ledger out', {
      item: 'ledger',
      text: 'The payments stay on the page, not in the vault.',
    }),
  ],
  [0, 1, 2, 3, 4, 13, 14, 15],
)

export const FIELD_CAMPAIGN = make(
  'Crimson Fields',
  'The crimson fields',
  'clear',
  'field',
  [
    n(-846, 67, 'Left of the line', 'hold', 'Hold the left of the line', {
      seconds: 8,
      squad: ['hook', 'guard', 'guard', 'tar'],
    }),
    n(-619, 79, 'Left of the line', 'clash', 'Reach Hadda’s standard', {
      squad: ['tar', 'net', 'guard'],
    }),
    n(
      -367,
      -59,
      'Standard hollow',
      'talk',
      'Meet Hadda under the banner',
      speech(
        'Hadda',
        'He wore your coat, but he never asked who was missing from the roll.',
        'Take the left seam of the field. I’ll bring the banner.',
      ),
    ),
    n(-115, -98, 'Standard hollow', 'use', 'Break the planted spear'),
    n(109, 49, 'The western furrow', 'escort', 'Lead Hadda along the covered furrow', {
      role: 'Hadda',
    }),
    n(351, 116, 'The western furrow', 'hold', 'Open a lane for the standard', {
      seconds: 9,
      squad: ['rod', 'hook', 'tar', 'guard'],
    }),
    n(585, 88, 'Broken wagon line', 'collect', 'Take the flag that fell by the cart', {
      item: 'field-flag',
    }),
    n(813, -47, 'Broken wagon line', 'deliver', 'Mark the clear flank', {
      item: 'field-flag',
      text: 'The riders can see the gap now.',
    }),
    n(1044, -79, 'Broken wagon line', 'clash', 'Clear the foot of the rise', {
      squad: ['tar', 'rod', 'guard', 'hook'],
    }),
    n(1290, 28, 'The ford', 'reach', 'Cross through the shallow ford'),
    n(1520, 142, 'The ford', 'use', 'Carry the standard above the water'),
    n(1765, 118, 'The ford', 'escort', 'Get Hadda across the flooded bank', { role: 'Hadda' }),
    n(2008, -26, 'Last cavalry charge', 'clash', 'Break the last charge', {
      squad: ['tar', 'guard', 'guard'],
      boss: 'Crown Field Captain',
    }),
    n(2239, -103, 'Last cavalry charge', 'reach', 'Leave the field through the northern gap'),
  ],
  [0, 1, 2, 3, 4, 12, 13, 14],
  { stormBeat: 3 },
)

export const NORTH_CAMPAIGN = make(
  'The Hollow Kingdom',
  'The northern store road',
  'snow',
  'snow',
  [
    n(-853, -53, 'The north windbreak', 'collect', 'Lift a sack of flour', { item: 'flour' }),
    n(-608, 47, 'The north windbreak', 'reach', 'Cross the windbreak behind the stone wall'),
    n(-348, 151, 'The empty mill', 'deliver', 'Bring flour to the landing', {
      item: 'flour',
      text: 'A fresh tally is cut into an empty sack.',
    }),
    n(-108, 52, 'The empty mill', 'use', 'Silence the knocking mill wheel'),
    n(125, -106, 'Sled track', 'reach', 'Follow the sled tracks away from the drift'),
    n(368, -116, 'Sled track', 'collect', 'Take a spare runner', { item: 'runner' }),
    n(607, 31, 'Sled track', 'deliver', 'Fit the runner to the abandoned sled', {
      item: 'runner',
      text: 'Its weight comes off the gate latch.',
    }),
    n(843, 135, 'Grain waystation', 'clash', 'Reach the treaty post', {
      squad: ['net', 'guard', 'hook'],
    }),
    n(1780, 22, 'The drift road', 'haul', 'Bring the grain to the loading dock'),
    n(2025, -64, 'Treaty stones', 'collect', 'Retrieve the broken treaty', { item: 'treaty' }),
    n(2260, -92, 'Treaty stones', 'clash', 'Hold the hill above the waystation', {
      squad: ['hook', 'tar', 'guard'],
    }),
    n(2487, 39, 'The river office', 'reach', 'Cross along the old boundary posts'),
    n(
      2760,
      139,
      'The river office',
      'talk',
      'Hear Mathis',
      speech(
        'Mathis',
        'That grain was promised to us before winter. Aethermoor closed the road first.',
        'None of that buys back what we did after the gates opened.',
      ),
    ),
    n(3027, 70, 'The river office', 'deliver', 'Leave the treaty with Mathis', {
      item: 'treaty',
      text: 'The marked halves finally sit together.',
    }),
  ],
  [0, 1, 2, 3, 9, 12, 13, 14],
)
