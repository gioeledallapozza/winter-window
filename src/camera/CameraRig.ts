import * as THREE from 'three'
import { CAMERA_RIG, EYE_HEIGHT } from '../config/camera'
import { MAX_DT } from '../config/simulation'

export class CameraRig {

    private targetX = 0
    private targetY = 0
    private targetZoom = 0

    private currentX = 0
    private currentY = 0
    private currentZoom = 0

    private parallaxX = 0
    private parallaxY = 0

    private pointerNdcX = 0 // Cursor position [-1,1]
    private pointerNdcY = 0 // [-1,1]

    private dragPointerId: number | null = null
    private lastX = 0
    private lastY = 0

    private domElement: HTMLElement

    constructor(element: HTMLElement) 
    {
        this.domElement = element
    }

    
    attach() 
    {
        this.domElement.addEventListener('contextmenu', this.handleContextMenu)
        this.domElement.addEventListener('wheel', this.handleWheel, { passive: false })
        this.domElement.addEventListener('pointerdown', this.handlePointerDown)
        this.domElement.addEventListener('pointermove', this.handlePointerMove)
        this.domElement.addEventListener('pointerup', this.handlePointerUp)
        this.domElement.addEventListener('pointercancel', this.handlePointerUp)
    }

    detach() 
    {
        if (!this.domElement) return

        this.domElement.removeEventListener('contextmenu', this.handleContextMenu)
        this.domElement.removeEventListener('wheel', this.handleWheel)
        this.domElement.removeEventListener('pointerdown', this.handlePointerDown)
        this.domElement.removeEventListener('pointermove', this.handlePointerMove)
        this.domElement.removeEventListener('pointerup', this.handlePointerUp)
        this.domElement.removeEventListener('pointercancel', this.handlePointerUp)
    }

    // Callback for removing the customHandler for right click
    private readonly handleContextMenu = (e: MouseEvent) => 
    {
        e.preventDefault()
    }

    private readonly handleWheel = (e: WheelEvent) => 
    {
        e.preventDefault()

        // Positive = scrool down // Negativa = scroll up 
        // important -e.deltaY otherwise it works opposite
        this.targetZoom = THREE.MathUtils.clamp(
            this.targetZoom - e.deltaY * CAMERA_RIG.zoomSpeed,
            0,
            1,
        )

        // Lerp function for smooth range limits
        this.clampTargetsToZoomRange()
    }

    private readonly handlePointerDown = (e: PointerEvent) => 
    {
        // e.button == 2 is the right click
        if (e.pointerType !== 'mouse' || e.button !== 2) return

        this.dragPointerId = e.pointerId
        this.lastX = e.clientX
        this.lastY = e.clientY
        this.domElement?.setPointerCapture(e.pointerId) // Redirect to this.domElement the next events pointermove/pointerup also outside canvas
    }

    private readonly handlePointerMove = (e: PointerEvent) => 
    {
        if (this.domElement) {
        
        // use getBoundingClientRect to keep NDC correct (do not use window.innerWidth/Height)
        const rect = this.domElement.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0) {
            const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1
            const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
            this.pointerNdcX = THREE.MathUtils.clamp(ndcX, -1, 1)
            this.pointerNdcY = THREE.MathUtils.clamp(ndcY, -1, 1)
        }
        }

        if (e.pointerId !== this.dragPointerId) return

        const dx = e.clientX - this.lastX
        const dy = e.clientY - this.lastY
        this.lastX = e.clientX
        this.lastY = e.clientY

        this.targetX -= dx * CAMERA_RIG.panSpeed
        this.targetY += dy * CAMERA_RIG.panSpeed

        this.clampTargetsToZoomRange()
    }

    private readonly handlePointerUp = (e: PointerEvent) => 
    {
        if (e.pointerId !== this.dragPointerId) return

        if (this.domElement?.hasPointerCapture(e.pointerId)) {
        this.domElement.releasePointerCapture(e.pointerId)
        }
        this.dragPointerId = null
    }

    private clampTargetsToZoomRange() 
    {
        const panRangeX = THREE.MathUtils.lerp(
            CAMERA_RIG.panRangeBase.x,
            CAMERA_RIG.panRangeZoomed.x,
            this.targetZoom,
        )
        const panRangeY = THREE.MathUtils.lerp(
            CAMERA_RIG.panRangeBase.y,
            CAMERA_RIG.panRangeZoomed.y,
            this.targetZoom,
        )

        this.targetX = THREE.MathUtils.clamp(this.targetX, -panRangeX, panRangeX)
        this.targetY = THREE.MathUtils.clamp(this.targetY, -panRangeY, panRangeY)
    }

    update(camera: THREE.Camera, baseDistance: number, dt: number) 
    {
        const clampedDt = Math.min(Math.max(dt, 0), MAX_DT)
        // Frame rate independent
        const k = 1 - Math.exp(-CAMERA_RIG.damping * clampedDt)

        this.currentX = THREE.MathUtils.lerp(this.currentX, this.targetX, k)
        this.currentY = THREE.MathUtils.lerp(this.currentY, this.targetY, k)
        this.currentZoom = THREE.MathUtils.lerp(this.currentZoom, this.targetZoom, k)

        const targetParallaxX = this.pointerNdcX * CAMERA_RIG.parallax
        const targetParallaxY = this.pointerNdcY * CAMERA_RIG.parallax
        this.parallaxX = THREE.MathUtils.lerp(this.parallaxX, targetParallaxX, k)
        this.parallaxY = THREE.MathUtils.lerp(this.parallaxY, targetParallaxY, k)

        const posX = this.currentX + this.parallaxX
        const posY = EYE_HEIGHT + this.currentY + this.parallaxY
        const posZ = baseDistance - this.currentZoom * CAMERA_RIG.maxZoom

        camera.position.set(posX, posY, posZ)

        // LookAtFollow = 1 ==> perpendicular to Z fron view
        const lookAtX = posX * CAMERA_RIG.lookAtFollow
        const lookAtY = EYE_HEIGHT + (posY - EYE_HEIGHT) * CAMERA_RIG.lookAtFollow
        camera.lookAt(lookAtX, lookAtY, 0)
    }
}
