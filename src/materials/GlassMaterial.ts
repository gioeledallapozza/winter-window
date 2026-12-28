import * as THREE from 'three'
import { float, length, mix, saturation, screenUV, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl'
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import type { Condensation } from '../simulation/Condensation.ts'
import { GLASS } from '../config/glass.ts'
import { Drops } from './glass/Drops.ts'
import { Frost } from './glass/Frost.ts'
import type { DropSimulation } from '../simulation/DropSimulation.ts'

type BlurNode = ReturnType<typeof gaussianBlur>

/**
 * The window glass: shows the interior render target, blurred and veiled where the glass is fogged.
 *
 * Layers, from back to front (each one is drawn over the previous one):
 * 1. fog: the interior blurred, glowing and veiled by the condensation
 * 2. drops: micro drops and sliding drops acting as tiny lenses over the fog
 * 3. water: the ridge of water pushed aside by the finger, a long lens along the wipe edge
 * 4. frost: ice crystals growing from the window frame and mullions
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

    public readonly waterStart = uniform(GLASS.waterStart)
    public readonly waterEnd = uniform(GLASS.waterEnd)
    public readonly waterGradientStep = uniform(GLASS.waterGradientStep)
    public readonly waterRefraction = uniform(GLASS.waterRefraction)
    public readonly waterRimDarkness = uniform(GLASS.waterRimDarkness)

    // Each gaussianBlur node owns two render targets that must be disposed.
    // They are created here in the constructor, never inside a node function (Fn):
    // three can build the shader more than once, and every build would create new blurs.
    private readonly blurs: BlurNode[]

    public readonly drops: Drops
    private readonly frost: Frost

    constructor(interiorTexture: THREE.Texture, condensation: Condensation, glassAspect: number, dropSimulation: DropSimulation)
    {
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

        this.drops = new Drops(glassAspect, dropSimulation)
        const withDrops = this.drops.applyDrops(foggedColor, interiorTexture, fog)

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
    // 2. WATER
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
}
