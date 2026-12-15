import * as THREE from 'three'
import { clamp, dot, Fn, length, max, smoothstep, uniform, uv, vec2, vec4 } from 'three/tsl'
import { NodeMaterial, type TextureNode, type WebGPURenderer } from 'three/webgpu'
import { PingPong } from './PingPong'

/** A brush segment in glass UV ([0, 1] on the glass). */
export type GlassStroke = {
    prev: THREE.Vector2
    curr: THREE.Vector2
}

export class Condensation {
    private pingPong: PingPong
    private material: NodeMaterial

    private prevUV = uniform(new THREE.Vector2(-10, -10)) // -10 because UV is [0,1], so the point stays outside the glass
    private currUV = uniform(new THREE.Vector2(-10, -10))

    private radius = uniform(0.06)
    private aspect = uniform(1)

    // Current humidity (r channel: 1 = fogged, 0 = clean). In other materials use textureNode.sample(uv).
    get textureNode(): TextureNode {
        return this.pingPong.textureNode
    }

    constructor(resolution: number, glassAspect: number) {
        // The long side gets the full resolution, the other one keeps the glass proportions
        const width = glassAspect >= 1 ? resolution : Math.round(resolution * glassAspect)
        const height = glassAspect >= 1 ? Math.round(resolution / glassAspect) : resolution

        this.pingPong = new PingPong(width, height)

        // The brush uses the real glass proportions, not width / height (rounded): circles stay circles
        this.aspect.value = glassAspect

        const sdSegment = Fn(([p, a, b]: [any, any, any]) => {
            const pa = p.sub(a).toVar()
            const ba = b.sub(a).toVar()

            const h = clamp(dot(pa, ba).div(max(dot(ba, ba), 0.00001)), 0.0, 1.0)

            return length(pa.sub(ba.mul(h)))
        })

        this.material = new NodeMaterial()
        this.material.colorNode = Fn(() => {
            const humidity = this.pingPong.textureNode.r // previous state

            const p = uv()
            const scaledP = vec2(p.x.mul(this.aspect), p.y)
            const a = this.prevUV
            const scaledA = vec2(a.x.mul(this.aspect), a.y)
            const b = this.currUV
            const scaledB = vec2(b.x.mul(this.aspect), b.y)

            const distance = sdSegment(scaledP, scaledA, scaledB)
            const mask = smoothstep(this.radius.mul(0.5), this.radius, distance)

            return vec4(humidity.mul(mask), 0.0, 0.0, 1.0)
        })()
    }

    update(renderer: WebGPURenderer, strokes: GlassStroke[]) {
        // For now only the first pointer wipes (more fingers in the next step)
        const stroke = strokes[0]
        if (stroke) {
            this.prevUV.value.copy(stroke.prev)
            this.currUV.value.copy(stroke.curr)
        } else {
            this.prevUV.value.set(-10, -10)
            this.currUV.value.set(-10, -10)
        }

        this.pingPong.step(renderer, this.material)
    }

    clear(renderer: WebGPURenderer) {
        this.pingPong.clear(renderer, 0xffffff) // white (1) = fogged, black (0) = clean
    }

    dispose() {
        this.pingPong.dispose()
        this.material.dispose()
    }
}
