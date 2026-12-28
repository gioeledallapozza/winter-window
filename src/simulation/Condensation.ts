import * as THREE from 'three'
import { clamp, dot, float, Fn, length, max, smoothstep, uniform, uv, vec2, vec4, mx_noise_float, vec3 } from 'three/tsl'
import { NodeMaterial, type Node, type TextureNode, type WebGPURenderer } from 'three/webgpu'
import { PingPong } from './PingPong'
import { MAX_DT } from '../config/simulation.ts'
import type { DropSimulation } from './DropSimulation.ts'

/** A brush segment in glass UV ([0, 1] on the glass). */
export type GlassStroke = {
    prev: THREE.Vector2
    curr: THREE.Vector2
}

// Distance from point P to the segment A-B
const sdSegment = Fn(([p, a, b]: [Node<'vec2'>, Node<'vec2'>, Node<'vec2'>]) => {

    const pa = p.sub(a).toVar() // A --> P vector
    const ba = b.sub(a).toVar() // Direction and A --> B Segment length

    // Projection of P on the segment A-B (0 = A, 1 = B)
    const h = clamp(dot(pa, ba).div(max(dot(ba, ba), 0.00001)), 0.0, 1.0)

    // Minimum distance from the segment to point P
    return length(pa.sub(ba.mul(h)))
})

/**
 * Condensation simulation on the glass (ping-pong, one texel = one point of the glass).
 * - r: humidity, 1 = fogged, 0 = clean
 * - g: water pushed aside by the finger, 1 = a lot, 0 = none
 */
export class Condensation {

    public readonly elapsed = uniform(0)

    private pingPong: PingPong
    private material: NodeMaterial

    private prevUV = uniform(new THREE.Vector2(-10, -10)) // -10 because UV is [0,1], so the point stays outside the glass
    private currUV = uniform(new THREE.Vector2(-10, -10))

    private readonly radius = uniform(0.06)
    private readonly aspect = uniform(1)

    private readonly dt = uniform(0) // delta time
    private readonly vel = uniform(0.15)
    private readonly texel = uniform(new THREE.Vector2(0, 0))
    private readonly numberTexel = uniform(4)
    private readonly regrowNoiseScale = uniform(3)
    private readonly regrowNoiseSpeed = uniform(0.03)
    private readonly edgeNoiseScale = uniform(15)
    private readonly edgeNoiseStrength = uniform(0.3)

    private readonly waterDecay = uniform(0.01)
    private readonly waterAmount = uniform(1)
    private readonly waterSharpness = uniform(7)

    // Current state (r = humidity, g = water). In other materials use textureNode.sample(uv).
    get textureNode(): TextureNode {
        return this.pingPong.textureNode
    }

    constructor(resolution: number, glassAspect: number, dropSimulation: DropSimulation) 
    {    
        // The long side gets the full resolution, the other one keeps the glass proportions
        const width = glassAspect >= 1 ? resolution : Math.round(resolution * glassAspect)
        const height = glassAspect >= 1 ? Math.round(resolution / glassAspect) : resolution

        this.texel.value.set(1/width, 1/height) // Texel dimension

        this.pingPong = new PingPong(width, height)

        // The brush uses the real glass proportions, not width / height (rounded): circles stay circles
        this.aspect.value = glassAspect

        this.material = new NodeMaterial()
        this.material.colorNode = Fn(() => {
            // Glass UV with the aspect corrected, so the brush is round
            const p = uv()
            const scaledP = vec2(p.x.mul(this.aspect), p.y)

            // PREVIOUS STATE
            const humidity = this.pingPong.textureNode.r
            const water = this.pingPong.textureNode.g

            // BRUSH: 0 where the finger cleans, 1 outside
            const mask = this.brushMask(scaledP)

            const dropClearMask = dropSimulation.textureNode.sample(uv()).g.oneMinus() // g channel contains the condensate cleaning

            // NEW STATE
            const newHumidity = this.updatedHumidity(humidity, scaledP).mul(mask).mul(dropClearMask)
            const newWater = this.updatedWater(water, humidity, mask)

            return vec4(newHumidity, newWater, 0.0, 1.0)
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
        // R: white (1) = fogged, black (0) = clean
        // G: white (1) = a lot of water, black (0) = no water
        this.pingPong.clear(renderer, 0xff0000)
    }

    dispose() {
        this.pingPong.dispose()
        this.material.dispose()
    }

    // The finger: 0 where it cleans, 1 outside, with an irregular edge. Must be called inside a Fn (it uses toVar)
    private brushMask(scaledP: Node<'vec2'>)
    {
        const a = this.prevUV
        const scaledA = vec2(a.x.mul(this.aspect), a.y)
        const b = this.currUV
        const scaledB = vec2(b.x.mul(this.aspect), b.y)

        const distance = sdSegment(scaledP, scaledA, scaledB).toVar() // toVar: assign only on variables

        // Irregular edge: a fine noise moves the edge a little in and out
        distance.addAssign(
            mx_noise_float(vec3(scaledP.mul(this.edgeNoiseScale), 0))
            .mul(this.radius.mul(this.edgeNoiseStrength)))

        // Clean up to half the radius, then a soft edge up to the radius
        return smoothstep(this.radius.mul(0.5), this.radius, distance)
    }

    // The glass fogs up again: faster where the neighbours are fogged, irregular thanks to a slow noise
    private updatedHumidity(humidity: Node<'float'>, scaledP: Node<'vec2'>)
    {
        const offset = this.texel.mul(this.numberTexel) // how many texels to move
        const neighborUp = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(0, 1)))).r
        const neighborDown = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(0, -1)))).r
        const neighborRight = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(1, 0)))).r
        const neighborLeft = this.pingPong.textureNode.sample(uv().add(offset.mul(vec2(-1, 0)))).r

        const average = (neighborUp.add(neighborDown).add(neighborRight).add(neighborLeft)).div(4)

        // scaledP so the noise is not stretched
        const noiseCoord = vec3(scaledP.mul(this.regrowNoiseScale), this.elapsed.mul(this.regrowNoiseSpeed))
        const noise = mx_noise_float(noiseCoord)
                        .remap(-0.5, 0.5, 0.2, 1)
                        .clamp(0, 1)

        // increase = vel × dt × (1 − humidity) × (neighbours + 0.3) × noise
        const increase = this.vel
                            .mul(this.dt)
                            .mul(float(1).sub(humidity))
                            .mul(average.add(0.3))
                            .mul(noise)

        return humidity.add(increase).clamp(0, 1)
    }

    // Water pushed aside by the finger: deposited on the brush edge, removed in the centre, slowly evaporating
    private updatedWater(water: Node<'float'>, humidity: Node<'float'>, mask: Node<'float'>)
    {
        // Edge of the brush: 0 in the centre (mask 0) and outside (mask 1), 1 halfway (mask 0.5)
        const band = mask.mul(float(1).sub(mask)).mul(4).pow(this.waterSharpness)

        const waterEvaporated = water.mul(this.waterDecay.mul(this.dt))

        // The finger can only push the condensation that was there before this frame:
        // on glass already cleaned (behind the finger) it deposits nothing
        const waterDeposit = band.mul(this.waterAmount).mul(humidity)

        // The centre of the brush removes the old water (× mask), the edge deposits the new one
        return max(water.sub(waterEvaporated).mul(mask), waterDeposit)
    }
}
