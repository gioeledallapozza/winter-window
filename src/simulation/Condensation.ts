import * as THREE from 'three'
import { clamp, dot, float, Fn, length, max, smoothstep, uniform, uv, vec2, vec4, mx_noise_float, vec3 } from 'three/tsl'
import { NodeMaterial, type TextureNode, type WebGPURenderer } from 'three/webgpu'
import { PingPong } from './PingPong'
import { MAX_DT } from '../config/simulation.ts'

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
    private elapsed = uniform(0)
    private dt = uniform(0) //delta time
    private vel = uniform(0.2)
    private texel = uniform(new THREE.Vector2(0, 0))
    private numberTexel = uniform(4)
    private noiseScale = uniform(3)
    private noiseSpeed = uniform(0.03)

    // Current humidity (r channel: 1 = fogged, 0 = clean). In other materials use textureNode.sample(uv).
    get textureNode(): TextureNode {
        return this.pingPong.textureNode
    }

    constructor(resolution: number, glassAspect: number) {
        // The long side gets the full resolution, the other one keeps the glass proportions
        const width = glassAspect >= 1 ? resolution : Math.round(resolution * glassAspect)
        const height = glassAspect >= 1 ? Math.round(resolution / glassAspect) : resolution

        this.texel.value.set(1/width, 1/height) // Texel dimension

        this.pingPong = new PingPong(width, height)

        // The brush uses the real glass proportions, not width / height (rounded): circles stay circles
        this.aspect.value = glassAspect

        // Calculates if the point P (a random pixel in the fragment) 
        const sdSegment = Fn(([p, a, b]: [any, any, any]) => {
            
            const pa = p.sub(a).toVar() // A --> P vector
            const ba = b.sub(a).toVar() // Direction and A --> B Segment length

            // Projection of the new P-A point in the segment B-A (in %)
            const h = clamp(dot(pa, ba).div(max(dot(ba, ba), 0.00001)), 0.0, 1.0)

            // gets the minium distance from the segment to point P
            return length(pa.sub(ba.mul(h)))
        })

        this.material = new NodeMaterial()
        this.material.colorNode = Fn(() => {
            
            // Calculate 3 point, p: the current claculate point, A, B the segment points
            const p = uv()
            const scaledP = vec2(p.x.mul(this.aspect), p.y)
            const a = this.prevUV
            const scaledA = vec2(a.x.mul(this.aspect), a.y)
            const b = this.currUV
            const scaledB = vec2(b.x.mul(this.aspect), b.y)

            const humidity = this.pingPong.textureNode.r // previous state

            const offset = this.texel.mul(this.numberTexel) // calculate the offset (how many texel to move)
            const neighborUp = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(0, 1)))).r // We read in direction up (0,1) 
            const neighborDown = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(0, -1)))).r
            const neighborRight = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(1, 0)))).r
            const neighborLeft = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(-1, 0)))).r
            
            const average = (neighborUp.add(neighborDown).add(neighborRight).add(neighborLeft)).div(4)

            const noiseCoord = vec3(scaledP.mul(this.noiseScale), this.elapsed.mul(this.noiseSpeed))
            // use scaled P so the aspect is correct a random point is ok.
            const noise = mx_noise_float(noiseCoord)
                            .remap(-0.5, 0.5, 0.2, 1)
                            .clamp(0, 1)

            // Calculate how much the condense return to normal after dt
            const increase = this.vel
                                .mul(this.dt)
                                .mul(float(1).sub(humidity)) // increase = vel × dt × (1 − humidity)
                                .mul(average.add(0.3))
                                .mul(noise)
                                

            const increasedHumidity = humidity.add(increase).clamp(0, 1)

            const distance = sdSegment(scaledP, scaledA, scaledB)
            // if it's from 0.03 and 0.06 smoothstep return a smooth nuance (es: 0.2, 0.5)
            const mask = smoothstep(this.radius.mul(0.5), this.radius, distance)

            return vec4(increasedHumidity.mul(mask), 0.0, 0.0, 1.0)
        })()
    }

    update(renderer: WebGPURenderer, strokes: GlassStroke[], dt: number)
    {
        this.dt.value = Math.min(dt, MAX_DT) // So if we change tab and come back there isn't a dt of 10+seconds
        this.elapsed.value += this.dt.value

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
