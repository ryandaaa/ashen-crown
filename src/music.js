export const woodsStyles = {
  woods: {
    bpm: 60,
    chords: [
      { tones: [50, 57, 62, 65], bass: 38 }, // Dm
      { tones: [55, 58, 62, 67], bass: 43 }, // Gm
      { tones: [48, 55, 60, 64], bass: 36 }, // C
      { tones: [45, 52, 57, 60], bass: 33 }, // Am
    ],
    padLevel: 0.06,
    padCutoff: 800,
    melodyLevel: 0.18,
    phrases: ['10001010', '10100010', '00101000', '10010010', '10101000', '01001010'],
    cadences: ['10000000', '00100000'],
    drums: false,
    birds: true,
  },
  duel: {
    bpm: 124,
    chords: [
      { tones: [50, 57, 62, 65], bass: 38 }, // Dm
      { tones: [55, 58, 62, 67], bass: 43 }, // Gm
      { tones: [46, 53, 58, 62], bass: 34 }, // Bb
      { tones: [45, 52, 57, 61], bass: 33 }, // A
    ],
    padLevel: 0.09,
    padCutoff: 1600,
    melodyLevel: 0.28,
    phrases: ['11011011', '11101010', '10111011', '11011010', '11110010'],
    cadences: ['11100000', '10101000'],
    drums: true,
    birds: false,
  },
}

export function chime(audio, t) {
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12)
  const phrase = [
    [74, 0],
    [81, 0.2],
    [77, 0.42],
    [86, 0.7],
    [81, 1.1],
  ]
  for (const [midi, offset] of phrase) {
    audio._pluck(hz(midi), t + offset, 0.09, 1.6, audio._musicBus)
  }
}
