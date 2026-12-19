// A short playable scene from Kael's return to the borderlands.
export const scout = { x: -189, y: 49 }
export const orders = { x: 1035, y: 10 }
const warning = [
  ['Mira', 'Keep your blade covered, Kael. The men across the bridge know that blue light.'],
  ['Kael', 'Whose colors do they wear?'],
  ['Mira', 'Yours. The Royal Guard. They took a sealed order from the last rider out of the capital.'],
  ['Kael', 'I buried every man in my company.'],
]
const discovery = [
  [
    'Sealed orders',
    'By command of the Crown, open the western gate at midnight. Admit the northern army without challenge.',
  ],
  ['Kael', 'The wax bears my king’s seal. Even the chip in the lion’s jaw.'],
  ['Kael', 'He let them in.'],
]
const after = [
  ['Mira', 'You found the order. Will you burn it?'],
  ['Kael', 'I carried his banner for twelve years. I can carry the truth a little farther.'],
  ['Kael', 'I’m keeping it. The main road runs east to the gate, and that’s where I’m going.'],
  ['Mira', 'Everyone in Emberfall knows which doors to knock on.'],
]
export function storyAt(player, wave, done) {
  if (wave === 1 || wave === 2) return null
  const near = (pos) => Math.hypot(player.x - pos.x, (player.y - pos.y) * 1.55) < 102
  if (near(scout)) return { name: 'Talk to Mira', lines: done ? after : warning }
  if (!done && wave === 3 && near(orders))
    return { name: 'Read the orders', lines: discovery, finish: true }
  return null
}
