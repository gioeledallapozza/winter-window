import * as THREE from 'three'
import { type WebGPURenderer } from 'three/webgpu'
import { INTERIOR_RESOLUTION_SCALE } from '../config/render.ts'

export class InteriorPass
{
    private renderTarget: THREE.RenderTarget

    get texture(): THREE.Texture {
        return this.renderTarget.texture
    }

    constructor()
    {
        // Create the render target to render the interior scene on
        this.renderTarget = 
            // Created once at 1x1: the real size is set by the useEffect in Experience (and on every resize)
            new THREE.RenderTarget(1, 1, {
            type: THREE.HalfFloatType,
            format: THREE.RGBAFormat,
            depthBuffer: true,
            stencilBuffer: false,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            generateMipmaps: false,
            samples: 0,
            colorSpace: THREE.NoColorSpace
        })
    }

    setSize(width: number, height: number, dpr: number)
    {
        this.renderTarget.setSize(Math.max(Math.floor(width * dpr * INTERIOR_RESOLUTION_SCALE), 1), Math.max(Math.floor(height * dpr * INTERIOR_RESOLUTION_SCALE), 1))
    }

    render(renderer: WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera)
    {
        const previousTarget = renderer.getRenderTarget()

        // There are two different scenes so one doesn't care about the other
        renderer.setRenderTarget(this.renderTarget)
        renderer.render(scene, camera)
        
        renderer.setRenderTarget(previousTarget)
    }

    dispose()
    {
        this.renderTarget.dispose()
    }
}
