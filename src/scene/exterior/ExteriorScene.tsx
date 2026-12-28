import * as THREE from 'three'
import { use, useEffect, useLayoutEffect, useMemo } from 'react'
import { WebGPURenderer } from 'three/webgpu'
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import type { Condensation } from '../../simulation/Condensation.ts'
import { EYE_HEIGHT } from '../../config/camera.ts'
import { GLASS_Z, WINDOW_SIZE } from '../../config/window.ts'
import { useLoader, useThree } from '@react-three/fiber'
import { configureGLTFLoader } from '../../three/loaders.ts'
import { ASSETS } from '../../config/assets.ts'
import { Lightmaps, loadLightmaps } from '../../lighting/Lightmaps.ts'
import { BakedMaterials } from '../../materials/BakedMaterials.ts'
import { GlassMaterial } from '../../materials/GlassMaterial.ts'
import { Snow } from '../../snow/Snow.ts'
import { SNOW } from '../../config/snow.ts'
import type { DropSimulation } from '../../simulation/DropSimulation.ts'

export function ExteriorScene({ interiorTexture, condensation, dropSimulation } : { interiorTexture: THREE.Texture, condensation: Condensation, dropSimulation: DropSimulation }){
    
    const gl = useThree((state) => state.gl) as unknown as WebGPURenderer
    const width = useThree((state) => state.size.width) // Width used to calculate how many snowflakes there are 
    const gltf = useLoader(GLTFLoader, ASSETS.exteriorGlb, configureGLTFLoader(gl))

    const snowCount = width < 768 ? SNOW.countMobile : SNOW.countDesktop

    const lightmaps: Lightmaps = use(loadLightmaps(gl))

    const bakedMaterials = useMemo(() => {
        return new BakedMaterials(lightmaps)
    }, [lightmaps])
    
    useLayoutEffect(() => {
        bakedMaterials.apply(gltf.scene)
    
        return () => {
            bakedMaterials.dispose()
        }
    }, [gltf, bakedMaterials])
    
    const glass = useMemo(() => {
        return new GlassMaterial(interiorTexture, condensation, WINDOW_SIZE.width / WINDOW_SIZE.height, dropSimulation)
    }, [interiorTexture, condensation, dropSimulation])

    useEffect(() => {
        return () => glass.dispose()
    }, [glass])

    const snow = useMemo(() => {
        return new Snow(SNOW.countDesktop)   
    }, [])

    useLayoutEffect(() => {
        snow.setCount(snowCount)
    }, [snow, snowCount])

    useEffect(() => {
        return () => snow.dispose()
    }, [snow])
    
    return(
        <>
            <primitive object={gltf.scene}/>
            <mesh position={[0, EYE_HEIGHT, GLASS_Z]} material={glass.material}>
                <planeGeometry args={[WINDOW_SIZE.width, WINDOW_SIZE.height]} />
            </mesh>
            <primitive object={snow.sprite}/>
        </>
    )
}