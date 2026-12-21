//Lightmaps.ts from JSON (images.Room_ambient.files["2048"])

import * as THREE from 'three'
import { type Node, type WebGPURenderer } from "three/webgpu";
import { ATLAS_MODES, lightmapKey, type AtlasName } from "../pipeline/blenderContract.ts";
import { ASSETS, LIGHTMAP_RESOLUTION } from '../config/assets.ts';
import { getKTX2Loader } from '../three/loaders.ts';
import { type KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { distance, float, mix, normalize, positionWorld, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import { FIRE_FLICKER } from '../config/lighting.ts';

// A voice in lightmaps.json → images["Room_fire"]
type LightmapEntry = {
  atlas: AtlasName            // ← "Room" | "Tree" | "Exterior"
  clipped_pct: number,
  max: number,
  scale: number
  files: Record<string, string>   // "2048" → "Room_fire.ktx2"
}

// Entire file
type LightmapsFile = {
  encoding: string, 
  decode: string,
  images: Record<string, LightmapEntry>
}

// waht we keep after the load
type LoadedLightmap = {
  texture: THREE.Texture
  scale: number
}


export class Lightmaps
{
    public readonly intensity = {
        ambient: uniform(1),
        fire: uniform(1),
        tree: uniform(1),
    }
    public readonly firePos = uniform(new THREE.Vector3())
    public readonly fireSway = uniform(0)

    private map: Record<string, LoadedLightmap>
    

    get(key: string): LoadedLightmap | undefined {
        return this.map[key]
    }

    constructor(map: Record<string, LoadedLightmap>)
    {
        this.map = map
    }

    lightNode(atlas: AtlasName) : Node<'vec3'>
    {
        let sum: Node<'vec3'> = vec3(0)
        
        for (const mode of ATLAS_MODES[atlas]) { // for ambient, light, tree
            const key = lightmapKey(atlas, mode)
            const loaded = this.map[key]
            if (!loaded) continue
            
            // get the texture on the UV 1 lightmaps (ingore alpha) and multiply for intensity and scale
            const baked = texture(loaded.texture, uv(1)).rgb.mul(loaded.scale)

            if (mode === "fire") {
                // 1 closer to fire = stronger flicker (1 near, 0 far)
                const k = smoothstep(FIRE_FLICKER.maxRadius, 0, distance(positionWorld, this.firePos))
                let fireTerm = baked.mul(mix(1, this.intensity.fire, k))

                // 2 flame sways left and right along X
                const dir = normalize(positionWorld.sub(this.firePos))
                const swayFactor = float(1).add(dir.x.mul(this.fireSway).mul(FIRE_FLICKER.swayStrength))
                fireTerm = fireTerm.mul(swayFactor)

                sum = sum.add(fireTerm)
            } else {
                // Multiply by mode intensity (ambient or tree)
                sum = sum.add(baked.mul(this.intensity[mode]))
            }
        }

        return sum
    }

    dispose()
    {
        Object.values(this.map).forEach((lightMap) => {
            lightMap.texture.dispose()
        })
        // Object.entries(this.map).forEach(([_, lightmap]) => {
        //     lightmap.texture.dispose()
        // })
    }
}

let promise: Promise<Lightmaps> | null = null

// Do not put this as async function but call an async function instead
export function loadLightmaps(renderer: WebGPURenderer) : Promise<Lightmaps>
{
    if (promise === null) {
        promise = load(renderer)
    }
    
    return promise
}

// An async function always returns a NEW promise at every call even if we return the same variable. With use() is fondamental otherwise it will load indefinitely
async function load(renderer: WebGPURenderer): Promise<Lightmaps>
{   
    const json: LightmapsFile = await (await fetch(ASSETS.lightmapsJson)).json() // Get the JSON file with all the lightMaps
    const loader: KTX2Loader = getKTX2Loader(renderer) // get the loader

    //iterate though the files
    const jobs: Promise<[string, LoadedLightmap]>[] = [] // An array of an Array of 2 elements
        
    // ATLAS MODES is an object like this <--- Represents all the keys (so all the files that needs to be loaded)
    //   Room: ['ambient', 'fire', 'tree'],
    //   Tree: ['ambient', 'fire', 'tree'],
    //   Exterior: ['ambient', 'fire'],
    Object.entries(ATLAS_MODES).forEach(([atlas, lightmapMode]) => {
        lightmapMode.forEach((mode) => {
            const key = lightmapKey(atlas as AtlasName, mode) // Return Atlas_Mode (ex: Room_ambient)

            const entry: LightmapEntry = json.images[key]
            if (entry == null)
                throw new Error("lightmpas.json: missing: " + key)
            const file: string = entry.files[String(LIGHTMAP_RESOLUTION)]
            if (file == null)
                throw new Error(key + " has missing resolution " + LIGHTMAP_RESOLUTION)

            const texture = loadOne(loader, key, file, entry.scale)
            jobs.push(texture)
        })
    })

    const pairs = await Promise.all(jobs)
    return new Lightmaps(Object.fromEntries(pairs)) //map: Record<string, LoadedLightmap>
}

// Use a separated funciton so we can sue await Promise.add(jobs) instead of waiting for one single every time.
async function loadOne(loader: KTX2Loader, key: string, file: string, scale: number) : Promise<[string, LoadedLightmap]>
{
    const texture = await loader.loadAsync(ASSETS.lightmapsDir + file)
    return [key, { texture, scale }]
}