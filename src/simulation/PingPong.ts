import * as THREE from 'three'
import { texture } from 'three/tsl'
import { QuadMesh, type NodeMaterial, type TextureNode, type WebGPURenderer } from 'three/webgpu'

export type PingPongOptions = {
    type?: THREE.TextureDataType
    filter?: THREE.MinificationTextureFilter & THREE.MagnificationTextureFilter
}

/**
 * Two render targets used alternately: each step reads the previous state (read)
 * and writes the new one (write), then swaps them.
 * Knows nothing about the simulation: the shader comes in from outside through step().
 */
export class PingPong {
    private read: THREE.RenderTarget
    private write: THREE.RenderTarget
    private quad: QuadMesh | null = null // created on the first step(), the type requires a material

    /**
     * Node that always points to the current state (its value is updated on every swap).
     * - Inside the simulation shader: use it directly (it reads the previous frame).
     * - In other materials: use textureNode.sample(uvNode), which follows the same value.
     */
    readonly textureNode: TextureNode

    get texture(): THREE.Texture {
        return this.read.texture
    }

    constructor(width: number, height: number, options: PingPongOptions = {}) {
        const { type = THREE.HalfFloatType, filter = THREE.LinearFilter } = options

        const createTarget = () => new THREE.RenderTarget(width, height, {
            type,
            format: THREE.RGBAFormat,
            minFilter: filter,
            magFilter: filter,
            depthBuffer: false,
        })

        this.read = createTarget()
        this.write = createTarget()
        this.textureNode = texture(this.read.texture)
    }

    // Draws the fullscreen quad with the material into write, then swaps. 
    step(renderer: WebGPURenderer, material: NodeMaterial) {
        const previousTarget = renderer.getRenderTarget()

        this.quad ??= new QuadMesh(material)
        this.quad.material = material
        renderer.setRenderTarget(this.write)
        this.quad.render(renderer)

        renderer.setRenderTarget(previousTarget)
        this.swap()
    }

    // Fills both targets with the same color (initial state).
    clear(renderer: WebGPURenderer, color: THREE.ColorRepresentation, alpha = 1) {
        const previousTarget = renderer.getRenderTarget()
        const previousColor = renderer.getClearColor(new THREE.Color())
        const previousAlpha = renderer.getClearAlpha()

        renderer.setClearColor(color, alpha)
        renderer.setRenderTarget(this.read)
        renderer.clear()
        renderer.setRenderTarget(this.write)
        renderer.clear()

        renderer.setClearColor(previousColor, previousAlpha)
        renderer.setRenderTarget(previousTarget)
    }

    // Resizes both targets (the content is lost: call clear() afterwards). 
    setSize(width: number, height: number) {
        this.read.setSize(width, height)
        this.write.setSize(width, height)
    }

    dispose() {
        this.read.dispose()
        this.write.dispose()
    }

    private swap() {
        [this.read, this.write] = [this.write, this.read]
        this.textureNode.value = this.read.texture
    }
}
