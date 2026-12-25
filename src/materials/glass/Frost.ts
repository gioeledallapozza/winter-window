import * as THREE from 'three'
import { abs, float, max, min, mix, mx_noise_float, smoothstep, uniform, uv, vec2, vec3 } from "three/tsl";
import type { Node } from 'three/webgpu'
import { FROST } from "../../config/glass/frost";
import { WINDOW_PANES, WINDOW_SIZE } from "../../config/window";

export class Frost
{
    public readonly cold: Node<'float'>
    public readonly frost: Node<'float'>

    private readonly frostWidth = uniform(FROST.frostWidth)
    private readonly frostBottom = uniform(FROST.frostBottom)
    private readonly frostScale = uniform(FROST.frostScale)
    private readonly frostSoftness = uniform(FROST.frostSoftness)
    private readonly frostSharpness = uniform(FROST.frostSharpness)

    private readonly warpFreq = uniform(FROST.warpFreq)
    private readonly warpAmount = uniform(FROST.warpAmount)

    private readonly frostColor = uniform(new THREE.Color(...FROST.frostColor))
    private readonly frostAmbient = uniform(FROST.frostAmbient)
    private readonly frostBacklight = uniform(FROST.frostBacklight)
    private readonly frostOpacity = uniform(FROST.frostOpacity)

    
    constructor()
    {
        // Match the UV with the REAL size of the WINDOW
        const p = uv().sub(0.5).mul(vec2(WINDOW_SIZE.width, WINDOW_SIZE.height))

        let d = this.distanceFromEdge(p, WINDOW_PANES[0])
        for(let i = 1; i < WINDOW_PANES.length; i++)
        {   // WINDOW_PANES[i] = x0, x1, y0, y1
            d = max(d, this.distanceFromEdge(p, WINDOW_PANES[i]))
        }

        const bottomness = float(WINDOW_SIZE.height / 2).sub(p.y) // 0 in the top 1.3 deep down
        const width = this.frostWidth.mul(bottomness.mul(this.frostBottom).add(1))
        this.cold = smoothstep(0, width, d).oneMinus()

        const warpedP = this.warp(p)
        const pattern = this.pattern(warpedP)
        const frost = smoothstep(this.cold.oneMinus(), this.cold.oneMinus().add(this.frostSoftness), pattern)
        
        const frameFrost = smoothstep(0.92, 1, this.cold.add(pattern.mul(0.1)))
        this.frost = max(frost, frameFrost)
    
    }

    // Frost on top of every layer: the room light scattered by the crystals, plus a cold ambient tint
    public applyFrost(color: Node<'vec3'>, blurColor3: Node<'vec3'>): Node<'vec3'>
    {
        const frostLit = blurColor3.mul(this.frostBacklight).add(this.frostColor.mul(this.frostAmbient))

        return mix(color, frostLit, this.frost.mul(this.frostOpacity))
    }

    // distance from the edge of a box
    private distanceFromEdge(p: Node<'vec2'>, box: readonly [number, number, number, number])
    {
        return min(min(p.x.sub(box[0]), float(box[1]).sub(p.x)), min(p.y.sub(box[2]), float(box[3]).sub(p.y)))
    }

    private pattern(p: Node<'vec2'>)
    {
        let sum: Node<'float'> = float(0)
        let weight = 0.5
        let frequency = 1

        for (let i = 0; i < 4; i++)
        {
            const n = mx_noise_float(vec3(p.mul(this.frostScale).mul(frequency), i))
            const crest = abs(n.mul(2)).clamp(0, 1).oneMinus().pow(this.frostSharpness)
            sum = sum.add(crest.mul(weight))

            weight *= 0.5
            frequency *= 2
        }

        return sum
    }

    private warp(p: Node<'vec2'>)
    {        
        const offsetX = mx_noise_float(vec3(p.mul(this.warpFreq), 10))
        const offsetY = mx_noise_float(vec3(p.mul(this.warpFreq), 11))

        return p.add(vec2(offsetX, offsetY).mul(this.warpAmount))
    }

}