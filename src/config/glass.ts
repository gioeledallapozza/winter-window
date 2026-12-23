// Starting values of the glass uniforms (they can be changed at runtime through GlassMaterial)
export const GLASS = {
  blurSigma: 3, // blur of each level, in texels of that level
  blurResolutionScale: 0.5, // each level is half the size of the previous one
  glow: 0.3,
  veilColor: [1.0, 0.88, 0.72], // warm, lit by the room
  // veilColor: [0.75, 0.85, 1.0], // cold, night
  // veilColor: [0.85, 0.88, 0.92], // neutral grey
  veilBrightness: 0.12,
  veilOpacity: 0.2,
  desaturation: 0.1,
  fogStart: 0.1,
  fogEnd: 0.7,
  dropCells: 50, // cells on the glass height (one drop per cell), for the first layer
  dropLayerScales: [1, 1.37, 1.83], // cells of each layer = dropCells × scale (not multiples, so the grids never line up)
  dropRadiusMin: 0.06, // in cell units
  dropRadiusMax: 0.25,
  dropDensity: 0.8, // share of EMPTY cells (0.5 = half of the cells have no drop)
  dropRefraction: 0.03, // in screen UV: how much room fits inside a drop
  dropRimDarkness: 0.3,
  waterStart: 0.2, // below this the water is invisible
  waterEnd: 0.6, // above this the water ridge is fully visible
  waterGradientStep: 0.002, // ~2 texels of the 512 simulation
  waterRefraction: 0.03,
  waterRimDarkness: 0.25,
} as const
