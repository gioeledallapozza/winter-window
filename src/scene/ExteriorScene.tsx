import * as THREE from 'three'
import { useMemo } from 'react'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import { mix, screenUV, texture, vec3 } from 'three/tsl'
import { EYE_HEIGHT, WINDOW_SIZE } from '../config'
import type { Condensation } from '../simulation/Condensation'

export function ExteriorScene({ interiorTexture, condensation } : { interiorTexture: THREE.Texture, condensation: Condensation }){
    
    const glassMaterial = useMemo(() => { 
        const mat = new MeshBasicNodeMaterial() 
        const interiorColor = texture(interiorTexture, screenUV)
        const condensationColor = vec3(0.85, 0.88, 0.92)
      
        // Same node used by the simulation: its value changes on every swap, so the glass always reads the latest state
        const humidity = condensation.textureNode.r

        mat.colorNode = mix(interiorColor, condensationColor, humidity)
        return mat
    }, [interiorTexture, condensation])
    
    return(
        <>
            <mesh position={[0, EYE_HEIGHT, 0]} material={glassMaterial}>
                <planeGeometry args={[WINDOW_SIZE.width, WINDOW_SIZE.height]} />
            </mesh>
        </>
    )
}