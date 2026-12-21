// The ship is five adjacent spaces in one route. The King is not seen here.
const stage = (x, y, zone, kind, name, extra = {}) => ({ x, y, zone, kind, name, ...extra })
const words = (name, ...lines) => ({ lines: lines.map((line) => [name, line]) })
export const SHIP_BEATS = [
  stage(-840, 95, 'Leeward rail', 'use', 'Belay Ilse’s line'),
  stage(-576, 32, 'Leeward rail', 'clash', 'Take the lee rail', {
    squad: ['guard', 'tar', 'guard'],
  }),
  stage(-322, -100, 'Cargo stair', 'use', 'Slip the cargo brake'),
  stage(-72, -132, 'Cargo stair', 'hold', 'Keep the hatch open', {
    seconds: 8,
    squad: ['hook', 'guard', 'net'],
  }),
  stage(146, -40, 'Bilge passage', 'reach', 'Descend the ladder behind the hatch'),
  stage(374, 32, 'Bilge passage', 'collect', 'Recover the pump handle', { item: 'pump' }),
  stage(609, 123, 'Bilge passage', 'deliver', 'Fit the handle to the bilge pump', {
    item: 'pump',
    text: 'The pump drains the steps below the hatch.',
  }),
  stage(835, 117, 'Bilge passage', 'clash', 'Clear the gang of the lower passage', {
    squad: ['net', 'hook', 'guard', 'guard'],
  }),
  stage(
    1109,
    10,
    'Mast deck',
    'talk',
    'Read the chalk beside the mainmast',
    words('Kael', 'Hold was full before the siege. They marked these to count them in the dark.'),
  ),
  stage(1362, -97, 'Mast deck', 'conductor', 'Strike the mainmast’s copper braid', {
    metal: 'mast',
    squad: ['tar', 'guard', 'guard', 'hook'],
  }),
  stage(1578, -49, 'Mast deck', 'hold', 'Keep the emergency tiller free', {
    seconds: 11,
    squad: ['rod', 'guard', 'tar', 'guard'],
  }),
  stage(1819, 49, 'Upper battery', 'reach', 'Cross the deck beneath the furled sail'),
  stage(2070, 153, 'Upper battery', 'rolling-cargo', 'Secure the rolling cargo'),
  stage(2357, 102, 'Upper battery', 'clash', 'Reach the chart room', {
    squad: ['rod', 'guard', 'tar'],
    boss: 'Royal Boatswain',
  }),
  stage(
    2629,
    -5,
    'Chart room',
    'talk',
    'Free Danek',
    words(
      'Danek',
      'Look at the coast. No smoke. The city never burned.',
      'The hold is still full of the king’s gold. I sailed slowly enough for the others to make shore.',
    ),
  ),
  stage(2834, -85, 'Chart room', 'collect', 'Take Danek’s sounding book', { item: 'soundings' }),
  stage(3091, -25, 'Stern davits', 'escort', 'Lead Danek to the stern davits', { role: 'Danek' }),
  stage(3343, 90, 'Stern davits', 'hold', 'Keep the launch ropes clear', {
    seconds: 8,
    squad: ['hook', 'net', 'tar', 'guard'],
  }),
  stage(3587, 109, 'Stern davits', 'deliver', 'Return the sounding book to Danek', {
    item: 'soundings',
    text: 'We’ll be at the first beacon before the watch knows we’re gone.',
  }),
  stage(3838, -7, 'Stern davits', 'reach', 'Take the longboat towards the first beacon'),
]

// Preserve completed old major objectives and keep in-progress combat replayable.
export const LEGACY_SHIP_BEATS = [0, 1, 2, 3, 4, 14, 19, 20]
export const SHIP_CAMPAIGN = {
  title: 'The One Ship',
  place: 'The royal ship',
  sky: 'storm',
  style: 'ship',
  layout: 2,
  path: SHIP_BEATS.map(({ x, y }) => [x, y]),
  beats: SHIP_BEATS,
}
