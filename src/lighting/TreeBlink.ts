import type { UniformNode } from "three/webgpu"
import { TREE_BLINK } from "../config/lighting.ts"

export class TreeBlink
{
    private uniform: UniformNode<'float', number>

    constructor(uniform: UniformNode<'float', number>)
    {
        this.uniform = uniform
    }

    update(time: number)
    {
        const { min, max, period } = TREE_BLINK
        const wave = 0.5 + 0.5 * Math.sin((time * Math.PI * 2) / period)
        this.uniform.value = min + (max - min) * wave
    }
}
