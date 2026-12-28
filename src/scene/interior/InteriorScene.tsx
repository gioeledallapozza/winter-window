import * as THREE from "three"
import { createPortal, useFrame, useLoader, useThree } from "@react-three/fiber"
import { use, useLayoutEffect, useMemo } from "react"
import { type WebGPURenderer } from "three/webgpu"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { configureGLTFLoader } from "../../three/loaders.ts"
import { ASSETS } from "../../config/assets.ts"
import { Lightmaps, loadLightmaps } from "../../lighting/Lightmaps.ts"
import { BakedMaterials } from "../../materials/BakedMaterials.ts"
import { FireFlicker } from "../../lighting/FireFlicker.ts"
import { TreeBlink } from "../../lighting/TreeBlink.ts"
import { FIRE_POINT_NAME } from "../../pipeline/blenderContract.ts"
import { Flames } from "../../fire/Flames.ts"


export function InteriorScene({ scene }: {scene: THREE.Scene}) {
    const gl = useThree((state) => state.gl) as unknown as WebGPURenderer
    const gltf = useLoader(GLTFLoader, ASSETS.interiorGlb, configureGLTFLoader(gl))
    
    const lightmaps: Lightmaps = use(loadLightmaps(gl))

    const bakedMaterials = useMemo(() => {
        return new BakedMaterials(lightmaps)
    }, [lightmaps])

    const fireflicker = useMemo(() => {
        return new FireFlicker(lightmaps.intensity.fire, lightmaps.fireSway)
    }, [lightmaps])
    
    const treeBlink = useMemo(() => {
        return new TreeBlink(lightmaps.intensity.tree)
    }, [lightmaps])

    const flames = useMemo(() => {
        return new Flames(lightmaps.intensity.fire)
    }, [lightmaps])

    useLayoutEffect(() => {
        bakedMaterials.apply(gltf.scene)

        const fireObject: THREE.Object3D | undefined = gltf.scene.getObjectByName(FIRE_POINT_NAME)

        if (!fireObject) return

        fireObject.getWorldPosition(lightmaps.firePos.value)

        // fireObject.position.x += 0.05
        fireObject.add(flames.group)

        return () => {
            bakedMaterials.dispose()
        }
    }, [gltf, bakedMaterials, flames, lightmaps])


    useFrame((state) => {
        fireflicker.update(state.clock.elapsedTime)
        treeBlink.update(state.clock.elapsedTime)
    }, 0)
    
    // Mount the first parameter (meshes) into the second parameter (scene)
    return createPortal(
        <>
            <primitive object={gltf.scene} />
        </>
    , scene)
}