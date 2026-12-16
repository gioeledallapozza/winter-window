import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { InteriorScene } from './InteriorScene.tsx'
import { ExteriorScene } from './ExteriorScene.tsx'
import { useFrame, useThree } from '@react-three/fiber'
import { CAMERA_TARGET, EYE_HEIGHT, getCameraDistance, WINDOW_SIZE } from '../config.ts'
import { Condensation, type GlassStroke } from '../simulation/Condensation.ts'
import { Pointers } from '../input/pointers.ts'
import { screenToGlassUV } from '../input/screenToGlassUV.ts'
import { type WebGPURenderer } from 'three/webgpu'

export function Experience()
{
    const { scene, camera, size, viewport } = useThree()
    const gl = useThree((state) => state.gl) as unknown as WebGPURenderer

    // StrictMode (dev only) runs this cleanup and then the effect again on the SAME object, already disposed.
    // It works because three's dispose() only frees GPU resources, which are recreated on the next use.
    // Rule: our dispose() methods must never make the object unusable (no null fields).
    const condensation = useMemo(() => new Condensation(512, WINDOW_SIZE.width / WINDOW_SIZE.height), [])
   
    useEffect(() => {
        condensation.clear(gl)

        return () => condensation.dispose()
    }, [condensation, gl])

    // Pointer input on the canvas. attach/detach are symmetric, so StrictMode is handled correctly
    const pointers = useMemo(() => new Pointers(gl.domElement), [gl])

    useEffect(() => {
        pointers.attach()

        return () => pointers.detach()
    }, [pointers])

    // Create the interior scene used to render the interior on a RenderTarget 
    // (that after we will use as a texture for the glass)
    const interiorScene = useMemo(() => new THREE.Scene(), [])

    // Create the render target to render the interior scene on
    const interiorRenderTarget = useMemo(() => {
        // Created once at 1x1: the real size is set by the useEffect below (and on every resize)
        return new THREE.RenderTarget(1, 1)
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
    
    useFrame((_, delta) => {
        // There are two different scenes so one doesn't care about the other
        gl.setRenderTarget(interiorRenderTarget)
        gl.render(interiorScene, camera)

        gl.setRenderTarget(null)

        // Screen (NDC) → glass UV: Experience is the only place that knows the screen is looking at the glass
        const glassStrokes: GlassStroke[] = pointers.strokes.map((stroke) => ({
            prev: screenToGlassUV(stroke.prev, camera, new THREE.Vector2()),
            curr: screenToGlassUV(stroke.curr, camera, new THREE.Vector2()),
        }))

        condensation.update(gl, glassStrokes, delta)
        pointers.endFrame()

        gl.render(scene, camera)
    }, 1)

    return (
        <>
            <InteriorScene scene={interiorScene}/>
            <ExteriorScene interiorTexture = {interiorRenderTarget.texture} condensation={condensation}/>
        </>
    )
}