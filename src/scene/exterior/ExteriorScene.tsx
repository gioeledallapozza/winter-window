import * as THREE from 'three'
import { use, useLayoutEffect, useMemo } from 'react'
import { MeshBasicNodeMaterial, WebGPURenderer } from 'three/webgpu'
import { mix, screenUV, texture, vec3 } from 'three/tsl'
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import type { Condensation } from '../../simulation/Condensation.ts'
import { EYE_HEIGHT } from '../../config/camera.ts'
import { GLASS_Z, WINDOW_SIZE } from '../../config/window.ts'
import { useLoader, useThree } from '@react-three/fiber'
import { configureGLTFLoader } from '../../three/loaders.ts'
import { ASSETS } from '../../config/assets.ts'
import { Lightmaps, loadLightmaps } from '../../lighting/Lightmaps.ts'
import { BakedMaterials } from '../../materials/BakedMaterials.ts'

export function ExteriorScene({ interiorTexture, condensation } : { interiorTexture: THREE.Texture, condensation: Condensation }){
    
    const gl = useThree((state) => state.gl) as unknown as WebGPURenderer
    const gltf = useLoader(GLTFLoader, ASSETS.exteriorGlb, configureGLTFLoader(gl))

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
    
    const glassMaterial = useMemo(() => { 
        const mat = new MeshBasicNodeMaterial() 
        const interiorColor = texture(interiorTexture, screenUV)
        const condensationColor = vec3(0.85, 0.88, 0.92)
      
        // Same node used by the simulation: its value changes on every swap, so the glass always reads the latest state
        const humidity = condensation.textureNode.r

         mat.colorNode = interiorColor
        // mat.colorNode = mix(interiorColor, condensationColor, humidity)
        return mat
    }, [interiorTexture, condensation])
    
    return(
        <>
            <primitive object={gltf.scene}/>
            <mesh position={[0, EYE_HEIGHT, GLASS_Z]} material={glassMaterial}>
                <planeGeometry args={[WINDOW_SIZE.width, WINDOW_SIZE.height]} />
            </mesh>
        </>
    )
}