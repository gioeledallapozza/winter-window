const BASE = import.meta.env.BASE_URL

export const ASSETS = {
  interiorGlb: `${BASE}models/Interior.glb`,
  exteriorGlb: `${BASE}models/Exterior.glb`,
  lightmapsJson: `${BASE}models/lightmaps.json`,
  lightmapsDir: `${BASE}models/lightmaps/`,
  basisTranscoder: `${BASE}basis/`,          // directory
} as const

// Which lightmap set to load: 4096, 2048, 1024 (keys in lightmaps.json → images.X.files)
export type LightmapResolution = 1024 | 2048 | 4096
export const LIGHTMAP_RESOLUTION: LightmapResolution = 4096