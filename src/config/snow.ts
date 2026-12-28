export const SNOW = {
    countMobile: 800,
    countDesktop: 2000,
    scaleFar: 0.012,
    scaleNear: 0.05,
    bounds: {
        x: { min: -2, max: 2 },
        y: { min: 0, max: 3.2 },
        z: { min: 0.1, max: 2.2 },
    },
    fallSpeedMin: 0.4,
    fallSpeedMax: 0.9,
    windSpeed: 0.15, // m/s
    swayFrequency: 1.5,
    swayAmount: 0.08,
    opacityFar: 0.9,
    opacityNear: 0.12,
    colorCold: [0.55, 0.62, 0.75],
    colorWarm: [1.0, 0.6, 0.3],
    warmRadius: 0.5,
} as const