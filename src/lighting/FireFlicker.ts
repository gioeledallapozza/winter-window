import type { UniformNode } from "three/webgpu"
import { FIRE_FLICKER } from "../config/lighting.ts"

export class FireFlicker
{
    private flickerUniform: UniformNode<'float', number>
    private swayUniform: UniformNode<'float', number>

    constructor(flickerUniform: UniformNode<'float', number>, swayUniform: UniformNode<'float', number>)
    {
        this.flickerUniform = flickerUniform
        this.swayUniform = swayUniform
    }

    update(time: number)
    {
        let value = FIRE_FLICKER.base
        for (const wave of FIRE_FLICKER.waves)
        {
            value += Math.sin(time * wave.freq * Math.PI * 2 + wave.phase) * wave.amp
        }
        this.flickerUniform.value = value * value

        this.swayUniform.value = Math.sin(time * FIRE_FLICKER.swayFreq * Math.PI * 2)
    }
}
