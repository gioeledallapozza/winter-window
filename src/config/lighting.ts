export const FIRE_FLICKER = {
  base: 1.0,
  // For a realistic flame use 3 different sin waves. The high freq and low amp simulates the flickering
  waves: [
    { amp: 0.20, freq: 0.6, phase: 0 },   // slow breathing
    { amp: 0.12, freq: 2.3, phase: 1.3 }, // flash
    { amp: 0.06, freq: 7.9, phase: 2.9 }, // flicker
  ],
  maxRadius: 4.5,    // radius in meters beyond which the flicker fades to 0
  swayStrength: 0.15, // lateral displacement force (x-direction)
  swayFreq: 0.3,     // frequency in Hz of the flame's swaying motion
} as const

// One sin is enough and realistic for the Bulbs of the tree
export const TREE_BLINK = {
  min: 0,
  max: 1.0,
  period: 3.0
} as const
