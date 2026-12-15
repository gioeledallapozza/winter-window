import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { InteriorScene } from './InteriorScene.tsx'
import { ExteriorScene } from './ExteriorScene.tsx'
import { useFrame, useThree } from '@react-three/fiber'
import { CAMERA_TARGET, EYE_HEIGHT, getCameraDistance } from '../config.ts'

export function Experience()
{
     const { gl, scene, camera, size, viewport } = useThree()

    // Create the interior scene used to render the interior on a RenderTarget 
    // (that after we will use as a texture for the glass)
    const interiorScene = useMemo(() => new THREE.Scene(), [])

    // Create the render target to render the interior scene on
    const interiorRenderTarget = useMemo(() => {
        // Use WebGLRenderTarget to avoid error of assignable with setRenderTarget that acept only a WebGLRenderTarget (works fine with WebGPU)
        return new THREE.WebGLRenderTarget(size.width * viewport.dpr, size.height * viewport.dpr)
    }, [])

    // When the dimension changes update the rendertarget
    useEffect(() => {
        interiorRenderTarget.setSize(size.width * viewport.dpr, size.height * viewport.dpr)
    }, [interiorRenderTarget, size, viewport])

    // Cleanup, only activates when the component dismount
    useEffect(() => {
        return () => interiorRenderTarget.dispose()
    }, [interiorRenderTarget])

    // Update camera settings
    useEffect(() => {
        const cameraDistance = getCameraDistance(viewport.aspect)

        camera.position.set(0, EYE_HEIGHT, cameraDistance)
        camera.lookAt(...CAMERA_TARGET)
    }, [camera, viewport.aspect])
    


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