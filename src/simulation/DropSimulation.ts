import * as THREE from 'three'
import { attribute, float, smoothstep, texture, length, uv, vec2, vec4 } from "three/tsl"
import { MeshBasicNodeMaterial, type TextureNode, type WebGPURenderer } from "three/webgpu"
import { MAX_DROPS, MAX_DT } from "../config/simulation"
import type { GlassStroke } from './Condensation'

const GRID_W = 16
const GRID_H = 12
const HUMIDITY_REGROW = 0.025

const BRUSH_RADIUS = 0.06

// Hardcoded i'm in a rush
function distToSegment(
    px: number, py: number,
    ax: number, ay: number,
    bx: number, by: number,
): number
{
    const pax = px - ax
    const pay = py - ay
    const bax = bx - ax
    const bay = by - ay
    const baLenSq = bax * bax + bay * bay
    
    const h = baLenSq > 0 ? Math.max(0, Math.min(1, (pax * bax + pay * bay) / baLenSq)) : 0

    return Math.hypot(pax - bax * h, pay - bay * h)
}

type Drop = 
{
    x: number, // x ∈ [0, glassAspect]
    y: number, // y ∈ [0, 1]
    radius: number,
    velY: number,
    velX: number,
    trailDist: number,
    nextTrailDist: number,
    pauseTimer: number,
    moving: boolean
}

// works in coorindates x ∈ [0, glassAspect] e y ∈ [0, 1]
export class DropSimulation
{
    public readonly textureNode: TextureNode

    private readonly glassAspect: number
    private readonly drops: Drop[] = []
    private readonly dummy = new THREE.Object3D()

    private readonly renderTarget: THREE.RenderTarget
    private readonly scene: THREE.Scene
    private readonly camera: THREE.OrthographicCamera
    private readonly movingArray = new Float32Array(MAX_DROPS)
    private readonly movingAttr: THREE.InstancedBufferAttribute
    private readonly material: MeshBasicNodeMaterial
    private readonly mesh: THREE.InstancedMesh

    private readonly previousClearColor = new THREE.Color()

    private readonly humidityGrid = new Float32Array(GRID_W * GRID_H).fill(1)

    constructor(resolution: number, glassAspect: number) 
    {   
        this.glassAspect = glassAspect

        // The long side gets the full resolution, the other one keeps the glass proportions
        const width = glassAspect >= 1 ? resolution : Math.round(resolution * glassAspect)
        const height = glassAspect >= 1 ? Math.round(resolution / glassAspect) : resolution

        this.renderTarget = new THREE.RenderTarget(width, height, {
                    type: THREE.HalfFloatType,
                    format: THREE.RGBAFormat,
                    minFilter: THREE.LinearFilter,
                    magFilter: THREE.LinearFilter,
                    depthBuffer: false,
        })

        this.textureNode = texture(this.renderTarget.texture)

        // Create the scene and the camera
        this.scene = new THREE.Scene()
        this.camera = new THREE.OrthographicCamera(0, glassAspect, 1, 0, -1, 1)
        
        // Do not use QUAD class we want to only render the drops, not an entire rectangle.
        this.movingAttr = new THREE.InstancedBufferAttribute(this.movingArray, 1)
        this.movingAttr.setUsage(THREE.DynamicDrawUsage)

        const geometry = new THREE.PlaneGeometry(1, 1)
        geometry.setAttribute('aMoving', this.movingAttr)

        // dome 2D: r = 0 in the center, r = 1 on edge; local normal in RG, height/mask in B.
        const vUv = uv()
        const centered = vUv.sub(vec2(0.5, 0.5)).mul(2)
        const dist = length(centered)
    
        // R channel: height of the dome parable 1 - r² 
        const domeHeight = float(1).sub(dist.mul(dist).min(1))
        // G channel: cleaning mask (1 in the center only if movingFlag = 1, otherwise 0)
        const movingFlag = attribute('aMoving', 'float')
        const clearMask = smoothstep(float(1), float(0.5), dist).mul(movingFlag)
        
        // Material
        this.material = new MeshBasicNodeMaterial()
        this.material.transparent = true
        this.material.depthTest = false
        this.material.depthWrite = false
        // CustomBlending to use MaxEquation
        this.material.blending = THREE.CustomBlending
        this.material.blendSrc = THREE.OneFactor
        this.material.blendDst = THREE.OneFactor
        this.material.blendEquation = THREE.MaxEquation  // retains the maximum color or alpha value between the source and destination pixels 
        // R = drop Height, G = condensate cleaning, B = 0, A = 1
        this.material.colorNode = vec4(domeHeight, clearMask, float(0), float(1))

        this.mesh = new THREE.InstancedMesh(geometry, this.material, MAX_DROPS)
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        this.mesh.frustumCulled = false
        this.scene.add(this.mesh)

        const initialCount = Math.min(60, MAX_DROPS)
        for (let i = 0; i < initialCount; i++) {
            const radius = 0.004 + Math.random() * 0.012 // 0.004 -- 0.016

            this.drops.push({
                x: this.randomSpawnX(),
                y: Math.random(),
                radius,
                velY: 0.05 + Math.random() * 0.25,
                velX: 0,
                trailDist: 0,
                nextTrailDist: this.randomTrailDist(),
                pauseTimer: 0,
                moving: radius > 0.011,
            })
        }

        this.syncInstances()
    }

    private syncInstances() {
        const count = Math.min(this.drops.length, MAX_DROPS)
        this.mesh.count = count

        for (let i = 0; i < count; i++) {
            const drop = this.drops[i]
            const diameter = drop.radius * 2
            // Three's WebGPURenderer normalizes RenderTarget sampling to top-down UV on both WebGPU and WebGL2
            const renderY = 1 - drop.y

            // Round when stationary, slightly stretched and tilted only while sliding
            const activeVelY = drop.moving && drop.pauseTimer <= 0 ? drop.velY : 0
            const stretch = 1.03 + Math.min(0.28, activeVelY * 1.1)
            const tilt = activeVelY > 0.005 ? Math.atan2(drop.velX, activeVelY) * 0.5 : 0

            this.dummy.position.set(drop.x, renderY, 0)
            this.dummy.rotation.set(0, 0, -tilt)
            this.dummy.scale.set(diameter, diameter * stretch, 1)
            this.dummy.updateMatrix()
            this.mesh.setMatrixAt(i, this.dummy.matrix)

            this.movingArray[i] = drop.moving ? 1 : 0
        }

        this.mesh.instanceMatrix.needsUpdate = true
        this.movingAttr.needsUpdate = true
    }

    update(renderer: WebGPURenderer, strokes: GlassStroke[], dt: number)
    {
        const clampedDt = Math.min(dt, MAX_DT)

        // Slow regrowth of the condense
        for (let k = 0; k < this.humidityGrid.length; k++) {
            this.humidityGrid[k] = Math.min(1, this.humidityGrid[k] + HUMIDITY_REGROW * clampedDt)
        }

        const initialCount = this.drops.length
        const newDrops: Drop[] = []

        // Movement, pause, wake and growth of stationary droplets
        // Movement, pause, wake and growth of stationary droplets
        for (let i = 0; i < initialCount; i++) {
            const drop = this.drops[i]

            if (drop.moving) {
                if (drop.pauseTimer > 0) {
                    drop.pauseTimer -= clampedDt
                    continue
                }

                if (Math.random() < 0.8 * clampedDt) {
                    drop.pauseTimer = 0.05 + Math.random() * 0.25
                    continue
                }

                drop.velY = Math.max(0, (drop.radius - 0.007) * 20)

                // Subtle lateral drift capped relative to velY so gravity always dominates
                if (Math.random() < 2.5 * clampedDt) {
                    drop.velX += (Math.random() - 0.5) * 0.04
                }
                drop.velX *= Math.pow(0.92, clampedDt * 60)
                const maxVelX = drop.velY * 0.22
                drop.velX = Math.max(-maxVelX, Math.min(maxVelX, drop.velX))

                const dy = drop.velY * clampedDt
                drop.y -= dy
                drop.x += drop.velX * clampedDt

                this.setHumidity(drop.x, drop.y, 0)

                drop.trailDist += dy
                if (drop.trailDist > drop.nextTrailDist) {
                    drop.trailDist = 0
                    drop.nextTrailDist = this.randomTrailDist()

                    if (this.drops.length + newDrops.length < MAX_DROPS && drop.radius > 0.0075) {
                        const miniR = 0.0018 + Math.random() * 0.0022
                        const areaSq = drop.radius * drop.radius - miniR * miniR

                        if (areaSq > 0) {
                            drop.radius = Math.sqrt(areaSq)

                            newDrops.push({
                                x: drop.x + (Math.random() - 0.5) * drop.radius * 0.8,
                                y: drop.y + drop.radius * 1.5 + miniR,
                                radius: miniR,
                                velY: 0,
                                velX: 0,
                                trailDist: 0,
                                nextTrailDist: this.randomTrailDist(),
                                pauseTimer: 0,
                                moving: false,
                            })
                        }
                    }

                    if (drop.radius < 0.008) {
                        drop.moving = false
                        drop.velX = 0
                        drop.trailDist = 0
                    }
                }
            } else {
                const humidity = this.getHumidity(drop.x, drop.y)
                drop.radius += (0.00015 + Math.random() * 0.0003) * clampedDt * humidity
                if (drop.radius > 0.011) {
                    drop.moving = true
                }
            }
        }

        if (newDrops.length > 0) {
            this.drops.push(...newDrops)
        }

        // Coalescence of large droplets
        for (let i = 0; i < this.drops.length; i++) {
            for (let j = i + 1; j < this.drops.length; j++) {
                const a = this.drops[i]
                const b = this.drops[j]

                const dx = a.x - b.x
                const dy = a.y - b.y
                const minDist = a.radius + b.radius

                if (dx * dx + dy * dy < minDist * minDist) {
                    const big = a.radius >= b.radius ? a : b

                    // It maintains the position and the state of motion of the larger droplet
                    a.x = big.x
                    a.y = big.y
                    a.velX = big.velX
                    a.velY = big.velY
                    a.moving = big.moving
                    a.radius = Math.min(0.022, Math.sqrt(a.radius * a.radius + b.radius * b.radius))

                    //Prevent the index i from pointing to a drop already consumed if b was a
                    if (a.radius > 0.011) {
                        a.moving = true
                        a.pauseTimer = 0
                    }

                    // If the smaller element is at index i, no special handling is needed because it remains in its merged position;
                    // we always remove the element at index j and decrement the index so as not to skip the next element.
                    this.drops.splice(j, 1)
                    j--
                }
            }
        }

        // Removal of drops that left the glass (bottom or sides)
        for (let i = this.drops.length - 1; i >= 0; i--) {
            const drop = this.drops[i]
            if (drop.y < -drop.radius || drop.x < -drop.radius || drop.x > this.glassAspect + drop.radius) {
                this.drops.splice(i, 1)
            }
        }
            
        // Slow replenishment of stationary micro-drops (up to 100, without exceeding MAX_DROPS)
         const targetCount = Math.min(100, MAX_DROPS)
        if (this.drops.length < targetCount && Math.random() < 3.0 * clampedDt) {
            const rx = this.randomSpawnX()
            const ry = Math.random()

            if (this.getHumidity(rx, ry) > 0.6) {
                this.drops.push({
                    x: rx,
                    y: ry,
                    radius: 0.003 + Math.random() * 0.003,
                    velY: 0,
                    velX: 0,
                    trailDist: 0,
                    nextTrailDist: this.randomTrailDist(),
                    pauseTimer: 0,
                    moving: false,
                })
            }
        }

        // Finger interaction: wipe drops under the stroke and spawn new ones on the pushed water ridge
        for (const stroke of strokes) {
            const ax = stroke.prev.x * this.glassAspect
            const ay = stroke.prev.y
            const bx = stroke.curr.x * this.glassAspect
            const by = stroke.curr.y

            // Clean the water drops
            for (let i = this.drops.length - 1; i >= 0; i--) {
                const drop = this.drops[i]
                if (distToSegment(drop.x, drop.y, ax, ay, bx, by) < BRUSH_RADIUS) {
                    this.drops.splice(i, 1)
                }
            }

            // Check humidity BEFORE clearing the grid under the finger
            const hasCondensation = this.getHumidity(bx, by) > 0.45

            // Generate drops from the accumulated water (only where condensation was present)
            const moveLen = Math.hypot(bx - ax, by - ay)
            if (hasCondensation && moveLen > 0.002 && this.drops.length < MAX_DROPS) {
                const dirX = (bx - ax) / moveLen
                const dirY = (by - ay) / moveLen

                const side = Math.random() < 0.5 ? 1 : -1
                const sx = bx + (-dirY) * side * BRUSH_RADIUS
                const sy = by + dirX * side * BRUSH_RADIUS

                const insideGlass = sx >= 0 && sx <= this.glassAspect && sy >= 0 && sy <= 1
                const edgeHasCondensation = insideGlass && this.getHumidity(sx, sy) > 0.35

                if (edgeHasCondensation && Math.random() < moveLen * 18) {
                    const radius = 0.007 + Math.random() * 0.007
                    this.drops.push({
                        x: sx,
                        y: sy,
                        radius,
                        velY: 0,
                        velX: 0,
                        trailDist: 0,
                        nextTrailDist: this.randomTrailDist(),
                        pauseTimer: 0,
                        moving: radius > 0.011,
                    })
                }
            }

            // Always clear humidity grid cells touched by the finger
            for (let gy = 0; gy < GRID_H; gy++) {
                const cy = (gy + 0.5) / GRID_H
                for (let gx = 0; gx < GRID_W; gx++) {
                    const cx = ((gx + 0.5) / GRID_W) * this.glassAspect
                    if (distToSegment(cx, cy, ax, ay, bx, by) < BRUSH_RADIUS) {
                        this.humidityGrid[gy * GRID_W + gx] = 0
                    }
                }
            }
        }

        this.syncInstances()

        const previousTarget = renderer.getRenderTarget()
        renderer.getClearColor(this.previousClearColor)
        const previousClearAlpha = renderer.getClearAlpha()

        renderer.setRenderTarget(this.renderTarget)
        renderer.setClearColor(0x000000, 0)
        renderer.clear()
        renderer.render(this.scene, this.camera)

        renderer.setRenderTarget(previousTarget)
        renderer.setClearColor(this.previousClearColor, previousClearAlpha)
    }

    dispose()
    {
        this.renderTarget.dispose()
        this.mesh.geometry.dispose()
        this.material.dispose()
        this.mesh.dispose()
    }

    private randomTrailDist(): number
    {
        return 0.045 + Math.random() * 0.085 // 0.045 -- 0.13
    }

    private randomSpawnX(): number
    {
        const margin = 0.04
        const span = Math.max(0, this.glassAspect - margin * 2)
        return margin + Math.random() * span
    }

    private cellIndex(x: number, y: number): number
    {
        const gx = Math.max(0, Math.min(GRID_W - 1, Math.floor((x / this.glassAspect) * GRID_W)))
        const gy = Math.max(0, Math.min(GRID_H - 1, Math.floor(y * GRID_H)))
        return gy * GRID_W + gx
    }

    private getHumidity(x: number, y: number): number
    {
        return this.humidityGrid[this.cellIndex(x, y)]
    }

    private setHumidity(x: number, y: number, val: number): void
    {
        this.humidityGrid[this.cellIndex(x, y)] = val
    }

    
}