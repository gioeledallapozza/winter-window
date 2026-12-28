import * as THREE from 'three'
import { distance, float, fwidth, length, mix, mx_cell_noise_float, screenUV, smoothstep, step, texture, uniform, uv, vec2, vec3 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import { DROPS } from '../../config/glass/drops.ts'
import type { DropSimulation } from '../../simulation/DropSimulation.ts'

/**
 * Water drops on the window glass.
 * Currently handles static procedural micro-drops in the condensation;
 * sliding drops will live here as well.
 */
export class Drops
{
    public readonly cells = uniform(DROPS.cells)
    public readonly radiusMin = uniform(DROPS.radiusMin)
    public readonly radiusMax = uniform(DROPS.radiusMax)
    public readonly density = uniform(DROPS.density)
    public readonly refraction = uniform(DROPS.refraction)
    public readonly rimDarkness = uniform(DROPS.rimDarkness)

    public readonly slideGrid = uniform(new THREE.Vector2(...DROPS.slideGrid))
    public readonly slideVel = uniform(DROPS.slideVel)
    public readonly slideRadiusMin = uniform(DROPS.slideRadiusMin)
    public readonly slideRadiusMax = uniform(DROPS.slideRadiusMax)
    public readonly slideDensity = uniform(DROPS.slideDensity)

    private readonly dropSimulation: DropSimulation
    private readonly aspect = uniform(1)

    constructor(glassAspect: number, dropSimulation: DropSimulation)
    {
        this.aspect.value = glassAspect
        this.dropSimulation = dropSimulation
    }

    // Draws the drop layers over the color. Layers with different (non multiple) cell counts hide the grid
    public applyDrops(color: Node<'vec3'>, interiorTexture: THREE.Texture, fog: Node<'float'>): Node<'vec3'>
    {
        const layer1 = this.dropLayer(this.cells.mul(DROPS.layerScales[0]), float(0), fog)
        const layer2 = this.dropLayer(this.cells.mul(DROPS.layerScales[1]), float(1), fog)
        const layer3 = this.dropLayer(this.cells.mul(DROPS.layerScales[2]), float(2), fog)

        const sliding = this.simulatedDrops(this.dropSimulation.textureNode)

        const withLayer1 = mix(color, this.dropColor(interiorTexture, layer1.toEdge), layer1.mask)
        const withLayer2 = mix(withLayer1, this.dropColor(interiorTexture, layer2.toEdge), layer2.mask)
        const withLayer3 = mix(withLayer2, this.dropColor(interiorTexture, layer3.toEdge), layer3.mask)

        // return withLayer3
        return mix(withLayer3, this.dropColor(interiorTexture, sliding.toEdge), sliding.mask)
    }

    // Shape: one drop per cell. Returns its mask (1 inside the drop) and toEdge (see below)
    private dropLayer(dropCells: Node<'float'>, seed: Node<'float'>, fog: Node<'float'>)
    {
        const p = this.glassUV().mul(dropCells)
        const cell = p.floor() // round down: in which cell you are
        const local = p.fract() // keep only the decimals: where you are inside the cell (0 to 1)

        // The cell index is the seed of the random values; the third coordinate says which value
        // (× 10 so the layers never share a value)
        const s = seed.mul(10)

        // Radius of the drop, in cell units (0.5 = touches the cell borders).
        // pow: many small drops, few big ones
        const radiusNoise = mx_cell_noise_float(vec3(cell, s.add(3))).pow(2.5)
        const baseRadius = mix(this.radiusMin, this.radiusMax, radiusNoise)
        const dropRadius = baseRadius.mul(fog) // drops grow while the glass fogs up again

        const dropCenter = vec2(
            mx_cell_noise_float(vec3(cell, s.add(1))),
            mx_cell_noise_float(vec3(cell, s.add(2)))
        ).remap(0, 1, this.radiusMax, float(1).sub(this.radiusMax)) // keeps the drop inside the cell

        const dropDistance = distance(local, dropCenter)

        // 1 inside, 0 outside, with an edge exactly one pixel wide (fwidth = how much the distance changes per pixel)
        const dropMask = smoothstep(dropRadius.sub(fwidth(dropDistance)), dropRadius, dropDistance).oneMinus()

        const dropPresence = step(this.density, mx_cell_noise_float(vec3(cell, s.add(4)))) // 0 or 1

        // Vector from the drop centre to this pixel, divided by the radius:
        // (0, 0) at the centre, length 1 on the edge, pointing outwards (like the normal of a dome seen from above)
        const toEdge = local.sub(dropCenter).div(dropRadius.max(0.0001)) // max: avoids divisions by 0

        return { mask: dropMask.mul(dropPresence), toEdge }
    }

    // Color: what a drop shows. The sharp interior, upside down (a drop is a tiny lens), with a dark rim
    private dropColor(interiorTexture: THREE.Texture, toEdge: Node<'vec2'>)
    {
        // screenUV.y goes down, the glass UV goes up: flip y so the lens flips the image on both axes
        const flippedToEdge = vec2(toEdge.x, toEdge.y.negate())
        // Minus = the lens flips the image: the top of the drop reads the room further down
        const lensUV = screenUV.sub(flippedToEdge.mul(this.refraction))
        const color = texture(interiorTexture, lensUV).rgb

        const rim = smoothstep(0.6, 1, length(toEdge)) // length(toEdge): 0 at the centre, 1 on the edge of the drop

        return color.mul(float(1).sub(rim.mul(this.rimDarkness)))
    }

    private simulatedDrops(dropMap: TextureNode)
    {
        // Same scheem of waterRidge in GlassMaterial.ts 
        // ~1.5 texel su 1024px
        const stepSize = float(0.0015)
        const offsetX = vec2(stepSize, 0)
        const offsetY = vec2(0, stepSize)

         const height = dropMap.sample(uv()).r
        const right = dropMap.sample(uv().add(offsetX)).r
        const left = dropMap.sample(uv().sub(offsetX)).r
        const up = dropMap.sample(uv().add(offsetY)).r
        const down = dropMap.sample(uv().sub(offsetY)).r

        const gradient = vec2(right.sub(left), up.sub(down))
        const mask = smoothstep(0.05, 0.2, height)

        // Normalize the toEdge
        const toEdge = gradient.negate().mul(3.5)

        return { mask, toEdge }
    }

    // Glass UV with the aspect corrected: a circle in this space is a circle on the glass
    private glassUV()
    {
        const p = uv()
        // Without this a drop of water would be wider than higher (the glass is wider than high, the UV is not)
        return vec2(p.x.mul(this.aspect), p.y)
    }
}


