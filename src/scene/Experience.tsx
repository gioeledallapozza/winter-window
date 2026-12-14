import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { InteriorScene } from './InteriorScene.tsx'
import { ExteriorScene } from './ExteriorScene.tsx'
import { useFrame, useThree } from '@react-three/fiber'

export function Experience()
{
     const { gl, scene, camera, size, viewport } = useThree()
    // Create the interior scene used to render the interior on a RenderTarget 
    // (that after we will use as a texture for the glass)
    const interiorScene = useMemo(() => new THREE.Scene(), [])

    // Create the render target to render the interior scene on
    const interiorRenderTarget = useMemo(() => {
        return new THREE.WebGLRenderTarget(size.width * viewport.dpr, size.height * viewport.dpr)
    }, [])

    // When the dimension changes update the rendertarget
    useEffect(() => {
        interiorRenderTarget.setSize(size.width * viewport.dpr, size.height * viewport.dpr)
        
        return () => interiorRenderTarget.dispose()
    }, [interiorRenderTarget, size, viewport])

    // Cleanup, only activates when the component dismount
    useEffect(() => {
        return () => interiorRenderTarget.dispose()
    }, [interiorRenderTarget])

    useFrame(() => {
        // There are two different scenes so one doesn't care about the other
        gl.setRenderTarget(interiorRenderTarget)
        gl.render(interiorScene, camera)

        gl.setRenderTarget(null)
        gl.render(scene, camera)
    }, 1)

    return (
        <>
            <InteriorScene scene={interiorScene}/>
            <ExteriorScene interiorTexture = {interiorRenderTarget.texture} />
        </>
    )
}