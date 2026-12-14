import * as THREE from 'three'
import { useMemo } from 'react'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import { screenUV, sin, texture, time, vec2 } from 'three/tsl'

export function ExteriorScene({ interiorTexture } : { interiorTexture: THREE.Texture}){
    
    const glassMaterial = useMemo(() => { 
        const mat = new MeshBasicNodeMaterial() 
        mat.colorNode =  texture(interiorTexture, screenUV)
        return mat
    }, [interiorTexture])
    
    return(
        <>
            <mesh material={glassMaterial}><planeGeometry args={[10, 10]} /></mesh>
        </>
    )
}