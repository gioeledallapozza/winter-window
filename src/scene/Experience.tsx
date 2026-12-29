import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { type WebGPURenderer } from 'three/webgpu'
import { InteriorScene } from './interior/InteriorScene.tsx'
import { ExteriorScene } from './exterior/ExteriorScene.tsx'
import { Condensation, type GlassStroke } from '../simulation/Condensation.ts'
import { Pointers } from '../input/pointers.ts'
import { screenToGlassUV } from '../input/screenToGlassUV.ts'
import { getCameraDistance, getCameraFov } from '../camera/cameraFraming.ts'
import { InteriorPass } from '../render/InteriorPass.ts'
import { CAMERA_TARGET, EYE_HEIGHT } from '../config/camera.ts'
import { WINDOW_SIZE } from '../config/window.ts'
import { DropSimulation } from '../simulation/DropSimulation.ts'
import { CameraRig } from '../camera/CameraRig.ts'

export function Experience({ onReady } : { onReady: () => void })
{
    const { scene, camera, size, viewport } = useThree()
    const gl = useThree((state) => state.gl) as unknown as WebGPURenderer

    const readyFrames = useRef(0)
    const readyFired = useRef(false)

    const dropSimulation = useMemo(() => new DropSimulation(1024, WINDOW_SIZE.width / WINDOW_SIZE.height), [])

    useEffect(() => {
        // dropSimulation.clear(gl) we don't need it because update() already clears it

        return () => dropSimulation.dispose()
    }, [dropSimulation])


    // StrictMode (dev only) runs this cleanup and then the effect again on the SAME object, already disposed.
    // It works because three's dispose() only frees GPU resources, which are recreated on the next use.
    // Rule: our dispose() methods must never make the object unusable (no null fields).
    const condensation = useMemo(() => new Condensation(512, WINDOW_SIZE.width / WINDOW_SIZE.height, dropSimulation), [dropSimulation])
   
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

    // Camera controls with right Click and zoom
    const cameraRig = useMemo(() => new CameraRig(gl.domElement), [gl])

    useEffect(() => {
        cameraRig.attach()

        return () => cameraRig.detach()
    }, [pointers])

    // Base camera distance
    const baseDistance = useMemo(() => getCameraDistance(), [])

    // Create the interior scene used to render the interior on a RenderTarget 
    // (that after we will use as a texture for the glass)
    const interiorScene = useMemo(() => new THREE.Scene(), [])

    const interiorPass = useMemo(() => new InteriorPass(), [])
    
    // Resize event: When the dimension changes update the rendertarget
    useEffect(() => {
         interiorPass.setSize(size.width, size.height, viewport.dpr)
    }, [interiorPass, size, viewport])

    // Cleanup
    useEffect(() => {
        return () => { interiorPass.dispose() }
    }, [interiorPass])


    // Update camera settings
    useEffect(() => {
        // Now controlled by CameraRig class
        // const cameraDistance = getCameraDistance()
        // camera.position.set(0, EYE_HEIGHT, cameraDistance)
        // camera.lookAt(...CAMERA_TARGET)

        const perspectiveCamera = camera as THREE.PerspectiveCamera
        // eslint-disable-next-line react-hooks/immutability
        perspectiveCamera.fov = getCameraFov(viewport.aspect)
        perspectiveCamera.updateProjectionMatrix()
    }, [camera, viewport.aspect])
    
    useFrame((_, delta) => {
        cameraRig.update(camera, baseDistance, delta)

        interiorPass.render(gl, interiorScene, camera)

        // Screen (NDC) → glass UV: Experience is the only place that knows the screen is looking at the glass
        const glassStrokes: GlassStroke[] = pointers.strokes.map((stroke) => ({
            prev: screenToGlassUV(stroke.prev, camera, new THREE.Vector2()),
            curr: screenToGlassUV(stroke.curr, camera, new THREE.Vector2()),
        }))

        dropSimulation.update(gl, glassStrokes, delta)
        condensation.update(gl, glassStrokes, delta)
        
        pointers.endFrame()

        gl.render(scene, camera)

        if (!readyFired.current) {
            readyFrames.current++
            if (readyFrames.current >= 2) {
                readyFired.current = true
                onReady()
            }
        }
    }, 1)

    return (
        <>
            <InteriorScene scene={interiorScene}/>
            <ExteriorScene interiorTexture = {interiorPass.texture} condensation={condensation} dropSimulation={dropSimulation} />
        </>
    )
}