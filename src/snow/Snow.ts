import * as THREE from 'three';
import { time, length, distance, smoothstep, uniform, uv, vec2, vec3, hash, instanceIndex, fract, mix, sin, float, abs, max } from "three/tsl";
import { type Node, Sprite, SpriteNodeMaterial } from "three/webgpu";
import { SNOW } from '../config/snow';

export class Snow
{
    public readonly sprite: Sprite

    private readonly material: SpriteNodeMaterial 

    // Coutn is not a uniform because the shader never reads it. But can be changed at runtime
    private readonly scaleFar = uniform(SNOW.scaleFar)
    private readonly scaleNear = uniform(SNOW.scaleNear)

    private readonly fallSpeedMin = uniform(SNOW.fallSpeedMin)
    private readonly fallSpeedMax = uniform(SNOW.fallSpeedMax)
    private readonly windSpeed = uniform(SNOW.windSpeed)
    private readonly swayFrequency = uniform(SNOW.swayFrequency)
    private readonly swayAmount = uniform(SNOW.swayAmount)

    private readonly opacityFar = uniform(SNOW.opacityFar)
    private readonly opacityNear = uniform(SNOW.opacityNear)

    private readonly colorCold = uniform(new THREE.Color(...SNOW.colorCold))
    private readonly colorWarm = uniform(new THREE.Color(...SNOW.colorWarm))
    private readonly warmRadius = uniform(SNOW.warmRadius)

    setCount(count : number)
    {
        this.sprite.count = count
    }

    constructor(count: number)
    {
        this.material = new SpriteNodeMaterial()

        const { position, near, speedNorm } = this.position()
        this.material.positionNode = position
        this.material.scaleNode = this.scale(near, speedNorm)
        this.material.colorNode = this.color(position, near)
        this.material.opacityNode = this.opacity(near)
        this.material.transparent = true
        this.material.depthWrite = false

        this.sprite = new Sprite(this.material)
        this.sprite.count = count
        this.sprite.frustumCulled = false
    }

    dispose()
    {
        this.material.dispose()
    }

    private position()
    {
        const seed = instanceIndex.mul(8)
        const { x: bx, y: by, z: bz } = SNOW.bounds

        const boxWidth = bx.max - bx.min
        const boxHeight = by.max - by.min
        const boxDepth = bz.max - bz.min

        // Random values: 0--1
        const hx = hash(seed.add(0))
        const hy = hash(seed.add(1))
        const hz = hash(seed.add(2)) // already normalized: it's the distance ---> NEAR
        const speedNorm = hash(seed.add(3))
        const speed = mix(this.fallSpeedMin, this.fallSpeedMax, speedNorm)
        const phase = hash(seed.add(4)).mul(Math.PI * 2)

        // Y: normalized movement 
        const yNorm = fract(hy.sub(time.mul(speed).div(boxHeight)))
        const y = yNorm.mul(boxHeight).add(by.min) // conversion in meteress

        // X: normalized wind
        const xNorm = fract(hx.add(time.mul(this.windSpeed).div(boxWidth)))
        const sway = sin(time.mul(this.swayFrequency).add(phase)).mul(this.swayAmount)
        const x = xNorm.mul(boxWidth).add(bx.min).add(sway) // conversion in meters

        // Z: fixed never changes
        const z = hz.mul(boxDepth).add(bz.min)

        return { position: vec3(x, y, z), near: hz, speedNorm } 
    }

    private opacity(near: Node<'float'>)
    {
        const d = distance(uv(), vec2(0.5))
        const inner = mix(float(0.25), float(0.0), near)
        const disc = smoothstep(inner, float(0.5), d).oneMinus()

        return disc.mul(mix(this.opacityFar, this.opacityNear, near))
    }

    private color(position: Node<'vec3'>, near: Node<'float'>)
    {
        const q = abs(position.xy.sub(vec2(0, 1.6))).sub(vec2(0.9, 0.65)) // Distance from the window
        const outside = length(max(q, vec2(0))) // 0 inside the rectangle, increases outside
        const warm = smoothstep(float(0), this.warmRadius, outside)
            .oneMinus()
            .mul(near.oneMinus())
            .pow(0.5)

        return mix(this.colorCold, this.colorWarm, warm)
    }

    private scale(near: Node<'float'>, speedNorm: Node<'float'>)
    {
        const baseScale = mix(this.scaleFar, this.scaleNear, near.pow(2))
        const stretch = mix(float(1.0), float(1.8), speedNorm)

        return vec2(baseScale, baseScale.mul(stretch))
    }
}