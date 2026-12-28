export const DROPS = {
    cells: 50, // cells on the glass height (one drop per cell), for the first layer
    layerScales: [1, 1.37, 1.83], // cells of each layer = cells × scale (not multiples, so the grids never line up)
    radiusMin: 0.06, // in cell units
    radiusMax: 0.25,
    density: 0.8, // share of EMPTY cells (0.5 = half of the cells have no drop)
    refraction: 0.03, // in screen UV: how much room fits inside a drop
    rimDarkness: 0.3,

    slideGrid: [18, 2], // more cells on X than Y so the columns are BIGGER
    slideVel: 0.2,
    slideDensity: 0.88,
    slideRadiusMin: 0.09,
    slideRadiusMax: 0.18
} as const
