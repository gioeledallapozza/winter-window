import * as THREE from 'three'
import { float, mix, mx_cell_noise_float, length, saturation, screenUV, smoothstep, texture, uniform, uv, vec2, vec3, step, distance, fwidth, vec4 } from 'three/tsl'
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import type { Condensation } from '../simulation/Condensation.ts'
import { GLASS } from '../config/glass.ts'
import { Frost } from './glass/Frost.ts'

type BlurNode = ReturnType<typeof gaussianBlur>

/**
 * The window glass: shows the interior render target, blurred and veiled where the glass is fogged.
 *
 * Layers, from back to front (each one is drawn over the previous one):
 * 1. fog: the interior blurred, glowing and veiled by the condensation
 * 2. micro drops: tiny lenses in the fog, showing the sharp interior upside down
 * 3. water: the ridge of water pushed aside by the finger, a long lens along the wipe edge
 *
 * Every effect has a "shape" method (where it is) and a "color" method (what it shows).
 */
export class GlassMaterial {
    public readonly material: MeshBasicNodeMaterial

    public readonly glow = uniform(GLASS.glow)
    public readonly veilColor = uniform(new THREE.Color(...GLASS.veilColor))
    public readonly veilBrightness = uniform(GLASS.veilBrightness)
    public readonly veilOpacity = uniform(GLASS.veilOpacity)
    public readonly desaturation = uniform(GLASS.desaturation)
    public readonly fogStart = uniform(GLASS.fogStart)
    public readonly fogEnd = uniform(GLASS.fogEnd)

    public readonly dropCells = uniform(GLASS.dropCells)
    public readonly dropRadiusMin = uniform(GLASS.dropRadiusMin)
    public readonly dropRadiusMax = uniform(GLASS.dropRadiusMax)
    public readonly dropDensity = uniform(GLASS.dropDensity)
    public readonly dropRefraction = uniform(GLASS.dropRefraction)
    public readonly dropRimDarkness = uniform(GLASS.dropRimDarkness)

    public readonly waterStart = uniform(GLASS.waterStart)
    public readonly waterEnd = uniform(GLASS.waterEnd)
    public readonly waterGradientStep = uniform(GLASS.waterGradientStep)
    public readonly waterRefraction = uniform(GLASS.waterRefraction)
    public readonly waterRimDarkness = uniform(GLASS.waterRimDarkness)

    private readonly aspect = uniform(1)

    // Each gaussianBlur node owns two render targets that must be disposed.
    // They are created here in the constructor, never inside a node function (Fn):
    // three can build the shader more than once, and every build would create new blurs.
    private readonly blurs: BlurNode[]

    private readonly frost: Frost

    constructor(interiorTexture: THREE.Texture, condensation: Condensation, glassAspect: number)
    {
        this.aspect.value = glassAspect

        // Blur pyramid: each level blurs the previous one at half resolution
        const level0 = texture(interiorTexture) // no screenUV here: the blur reads it with its own fullscreen quad
        const blurOptions = { resolutionScale: GLASS.blurResolutionScale }

        const blur1 = gaussianBlur(level0, 1, GLASS.blurSigma, blurOptions) // input, direction, sigma, options
        const blur2 = gaussianBlur(blur1.getTextureNode(), 1, GLASS.blurSigma, blurOptions)
        const blur3 = gaussianBlur(blur2.getTextureNode(), 1, GLASS.blurSigma, blurOptions)
        this.blurs = [blur1, blur2, blur3]

        // STATE OF THE GLASS (from the simulation)
        // Same node used by the simulation: its value changes on every swap, so the glass always reads the latest state
        const humidity = condensation.textureNode.r

        // How fogged the glass LOOKS: clear below fogStart, fully fogged above fogEnd
        const fog = smoothstep(this.fogStart, this.fogEnd, humidity)

        // LAYERS, from back to front
        const foggedColor = this.foggedColor(interiorTexture, fog)
        const withDrops = this.withDrops(foggedColor, interiorTexture, fog)
        const withWater = this.withWater(withDrops, interiorTexture, condensation)

        this.frost = new Frost()
        const blurColor3 = blur3.getTextureNode().sample(screenUV).rgb
        const withFrost = this.frost.applyFrost(withWater, blurColor3)
    
        this.material = new MeshBasicNodeMaterial()
        this.material.colorNode = vec4(withFrost, 1)
    }
    
    // Frees GPU resources only: the object stays usable (StrictMode runs dispose and then reuses it)
    dispose()
    {
        for (const blur of this.blurs) blur.dispose()
        this.material.dispose()
    }

    //
    // 1. FOG
    //

    // The interior seen through the condensation: blurred, glowing, veiled and desaturated by fog.
    private foggedColor(interiorTexture: THREE.Texture, fog: Node<'float'>)
    {
        const [blur1, blur2, blur3] = this.blurs

        const interiorColor = texture(interiorTexture, screenUV)

        // On the glass every level is read with screenUV
        const blurColor1 = blur1.getTextureNode().sample(screenUV)
        const blurColor2 = blur2.getTextureNode().sample(screenUV)
        const blurColor3 = blur3.getTextureNode().sample(screenUV)

        const lod = fog.mul(3) // fog [0, 1] → blur level [0, 3]

        // Weight of each blur level: each one fills up only after the previous one is full
        const weight1 = lod.sub(0).clamp(0, 1)
        const weight2 = lod.sub(1).clamp(0, 1)
        const weight3 = lod.sub(2).clamp(0, 1)

        // Chain of mixes: only two neighbouring levels are blended, so there is no double image
        const step1 = mix(interiorColor, blurColor1, weight1)
        const step2 = mix(step1, blurColor2, weight2)
        const step3 = mix(step2, blurColor3, weight3)

        // Free bloom: blur3 is the scene blurred a lot; adding it to the image spreads the lights into a halo
        const colorBloomed = step3.add(blurColor3.mul(fog).mul(this.glow))

        // Veil: light scattered by the droplets, lowers the contrast
        const veilColor = this.veilColor.mul(this.veilBrightness)
        const color = mix(colorBloomed, veilColor, this.veilOpacity.mul(fog))

        // Fogged glass has duller colours
        return saturation(color, float(1).sub(this.desaturation.mul(fog)))
    }

    //
    // 2. MICRO DROPS
    //

    // Draws the drop layers over the color. Layers with different (non multiple) cell counts hide the grid
    private withDrops(color: Node<'vec3'>, interiorTexture: THREE.Texture, fog: Node<'float'>)
    {
        const layer1 = this.dropLayer(this.dropCells.mul(GLASS.dropLayerScales[0]), float(0), fog)
        const layer2 = this.dropLayer(this.dropCells.mul(GLASS.dropLayerScales[1]), float(1), fog)
        const layer3 = this.dropLayer(this.dropCells.mul(GLASS.dropLayerScales[2]), float(2), fog)

        const withLayer1 = mix(color, this.dropColor(interiorTexture, layer1.toEdge), layer1.mask)
        const withLayer2 = mix(withLayer1, this.dropColor(interiorTexture, layer2.toEdge), layer2.mask)
        const withLayer3 = mix(withLayer2, this.dropColor(interiorTexture, layer3.toEdge), layer3.mask)

        return withLayer3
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
        const baseRadius = mix(this.dropRadiusMin, this.dropRadiusMax, radiusNoise)
        const dropRadius = baseRadius.mul(fog) // drops grow while the glass fogs up again

        const dropCenter = vec2(
            mx_cell_noise_float(vec3(cell, s.add(1))),
            mx_cell_noise_float(vec3(cell, s.add(2)))
        ).remap(0, 1, this.dropRadiusMax, float(1).sub(this.dropRadiusMax)) // keeps the drop inside the cell

        const dropDistance = distance(local, dropCenter)

        // 1 inside, 0 outside, with an edge exactly one pixel wide (fwidth = how much the distance changes per pixel)
        const dropMask = smoothstep(dropRadius.sub(fwidth(dropDistance)), dropRadius, dropDistance).oneMinus()

        const dropPresence = step(this.dropDensity, mx_cell_noise_float(vec3(cell, s.add(4)))) // 0 or 1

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
        const lensUV = screenUV.sub(flippedToEdge.mul(this.dropRefraction))
        const color = texture(interiorTexture, lensUV).rgb

        const rim = smoothstep(0.6, 1, length(toEdge)) // length(toEdge): 0 at the centre, 1 on the edge of the drop

        return color.mul(float(1).sub(rim.mul(this.dropRimDarkness)))
    }

    //
    // 3. WATER
    //

    // Draws the water ridge over the color
    private withWater(color: Node<'vec3'>, interiorTexture: THREE.Texture, condensation: Condensation)
    {
        const { water, gradient } = this.waterRidge(condensation)
        const waterMask = smoothstep(this.waterStart, this.waterEnd, water)

        return mix(color, this.waterColor(interiorTexture, gradient), waterMask)
    }

    // Shape: how much water there is, and the gradient (an arrow pointing to the top of the ridge, long where it is steep)
    private waterRidge(condensation: Condensation)
    {
        const map = condensation.textureNode
        const offsetX = vec2(this.waterGradientStep, 0)
        const offsetY = vec2(0, this.waterGradientStep)

        // The simulation texture is read with the plain glass uv(), not glassUV()
        const water = map.sample(uv()).g
        const waterRight = map.sample(uv().add(offsetX)).g
        const waterLeft = map.sample(uv().sub(offsetX)).g
        const waterUp = map.sample(uv().add(offsetY)).g
        const waterDown = map.sample(uv().sub(offsetY)).g

        const gradient = vec2(waterRight.sub(waterLeft), waterUp.sub(waterDown))

        return { water, gradient }
    }

    // Color: what the water shows. The sharp interior bent across the ridge, darker where the slope is steep
    private waterColor(interiorTexture: THREE.Texture, gradient: Node<'vec2'>)
    {
        // Same lens as the drops: flip y (screenUV goes down) and move against the gradient
        const flippedGradient = vec2(gradient.x, gradient.y.negate())
        const lensUV = screenUV.sub(flippedGradient.mul(this.waterRefraction))
        const color = texture(interiorTexture, lensUV).rgb

        return color.mul(float(1).sub(length(gradient).mul(this.waterRimDarkness)))
    }

    // Glass UV with the aspect corrected: a circle in this space is a circle on the glass. Used by the drops.
    private glassUV()
    {
        const p = uv()
        // Without this a drop of water would be wider than higher (the glass is wider than high, the UV is not)
        return vec2(p.x.mul(this.aspect), p.y)
    }
}
