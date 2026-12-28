// Everything that is decided in blender / in the export scripts. If the pipeline change --> change this file 

export const LIGHTMAP_MODES = ['ambient', 'fire', 'tree'] as const
export type LightmapMode = (typeof LIGHTMAP_MODES)[number]

// Which bake exists (Exterior does not have "tree")
export const ATLAS_MODES = {
  Room: ['ambient', 'fire', 'tree'],
  Tree: ['ambient', 'fire', 'tree'],
  Exterior: ['ambient', 'fire'],
} as const satisfies Record<string, readonly LightmapMode[]>
export type AtlasName = keyof typeof ATLAS_MODES

// Keys for extras glTF (in three: object.userData), on the node or on the parent
export const ATLAS_USERDATA_KEY = 'lightmap_atlas'

// Nomi dei nodi
export const BULB_PREFIX = 'Bulbs_'              // Bulbs_Tree_01..04, Bulbs_Garland_Red/Green/Yellow
export const FIRE_POINT_NAME = 'Helper_FirePoint'

// Name of an image in lightmaps.json → images[...]
export function lightmapKey(atlas: AtlasName, mode: LightmapMode) {
  return `${atlas}_${mode}` as const
}
