import * as THREE from 'three'
import { color, texture, uniform } from "three/tsl";
import type { Node } from 'three/webgpu';
import type { Lightmaps } from "../lighting/Lightmaps";
import { MeshBasicNodeMaterial, type Material, type Object3D } from "three/webgpu";
import { ATLAS_USERDATA_KEY, BULB_PREFIX, type AtlasName } from '../pipeline/blenderContract';

export class BakedMaterials
{
    public readonly bulbIntensity = uniform(3)

    private lightmaps: Lightmaps
    private cache = new Map<string, Material>()

    constructor(lightmaps: Lightmaps)
    {
        this.lightmaps = lightmaps
    }

    apply(root: Object3D)
    {
        root.traverse((child) => {
            if (child instanceof THREE.Mesh)
            {
                child.material = this.forMesh(child)
            }
        })
    }

    dispose()
    {
        for (const material of this.cache.values())
        {
            material.dispose()
        }
        this.cache.clear()
    }

    private forMesh(mesh: THREE.Mesh) : Material
    {
        mesh.userData.originalMaterial ??= mesh.material // use this to avoid errors with StrictMode
        const atlas: AtlasName | undefined = mesh.userData[ATLAS_USERDATA_KEY] ?? mesh.parent?.userData[ATLAS_USERDATA_KEY]
        const oldMaterial = mesh.userData.originalMaterial as THREE.MeshStandardMaterial

        // 1. Bulb
        if (mesh.name.startsWith(BULB_PREFIX) || mesh.parent?.name.startsWith(BULB_PREFIX))
        {
            return this.getOrCreate(oldMaterial.uuid, () => {
                const mat = new MeshBasicNodeMaterial()
                mat.colorNode = color(oldMaterial.emissive)
                    .mul(this.bulbIntensity)
                    .mul(this.lightmaps.intensity.tree)
                return mat
            })
        }

        if (atlas == null) return oldMaterial

        // 2. Mask
        if (oldMaterial.alphaTest > 0)
        {
            return this.getOrCreate(oldMaterial.uuid, () => {
                const mat = new MeshBasicNodeMaterial()
                mat.colorNode = this.lightmaps.lightNode(atlas) // return che sums of the lightMaps intensity
                mat.opacityNode = oldMaterial.map != null ? texture(oldMaterial.map).a : null
                mat.alphaTest = oldMaterial.alphaTest
                mat.side = oldMaterial.side
                return mat
            })
        }

        // 3. Room or Tree opaque
        if (atlas === "Room" || atlas === "Tree")
        {
            return this.getOrCreate(atlas, () => {
                const mat = new MeshBasicNodeMaterial()
                mat.colorNode = this.lightmaps.lightNode(atlas)
                return mat
            })
        }

        // 4. Exterior
        if (atlas === "Exterior")
        {
            return this.getOrCreate(oldMaterial.uuid, () => {
                const mat = new MeshBasicNodeMaterial()
                const tint = color(oldMaterial.color).rgb
                const baseColor: Node<'vec3'> = oldMaterial.map != null
                    ? texture(oldMaterial.map).rgb.mul(tint)
                    : tint
                mat.colorNode = baseColor.mul(this.lightmaps.lightNode("Exterior"))
                return mat
            })
        }

        return oldMaterial
    }


    // Private Helper
    private getOrCreate(key: string, create: () => MeshBasicNodeMaterial): MeshBasicNodeMaterial {
        let mat = this.cache.get(key) as MeshBasicNodeMaterial | undefined
        if (!mat) {
            mat = create()
            this.cache.set(key, mat)
        }
        return mat
    }


}