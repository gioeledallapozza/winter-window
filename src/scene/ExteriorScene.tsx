import * as THREE from 'three'
import { useMemo } from 'react'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import { screenUV, texture } from 'three/tsl'
import { EYE_HEIGHT } from '../config'

export function ExteriorScene({ interiorTexture } : { interiorTexture: THREE.Texture}){
    
    const glassMaterial = useMemo(() => { 
        const mat = new MeshBasicNodeMaterial() 
        mat.colorNode =  texture(interiorTexture, screenUV)
        return mat
    }, [interiorTexture])
    
    return(
        <>
            <mesh position={[0, EYE_HEIGHT, 0]} material={glassMaterial}>
                <planeGeometry args={[10, 10]} />
            </mesh>
        </>
    )
}