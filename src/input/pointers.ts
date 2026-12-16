import * as THREE from 'three'

// A pointer's movement during the current frame, in NDC ([-1, 1], y up). 
export type Stroke = {
    readonly id: number
    readonly type: string // 'mouse' | 'touch' | 'pen'
    readonly prev: THREE.Vector2
    readonly curr: THREE.Vector2
}

type Track = {
    id: number
    type: string
    prev: THREE.Vector2
    curr: THREE.Vector2
    released: boolean // lifted, but still kept until endFrame() so its last segment is drawn
}

/**
 * Turns pointer events (which arrive whenever the browser wants) into segments per frame.
 * One track per pointerId, only while pressed (mouse button or finger down).
 * Knows nothing about the scene: whoever reads `strokes` converts NDC into what they need.
 *
 * Every frame: read `strokes`, then call `endFrame()`.
 */
export class Pointers {
    private element: HTMLElement
    private tracks = new Map<number, Track>()

    constructor(element: HTMLElement) {
        this.element = element
    }

    get strokes(): Stroke[] {
        return Array.from(this.tracks.values())
    }

    attach() {
        this.element.addEventListener('pointerdown', this.onPointerDown)
        this.element.addEventListener('pointermove', this.onPointerMove)
        this.element.addEventListener('pointerup', this.onPointerUp)
        this.element.addEventListener('pointercancel', this.onPointerUp)
    }

    detach() {
        this.element.removeEventListener('pointerdown', this.onPointerDown)
        this.element.removeEventListener('pointermove', this.onPointerMove)
        this.element.removeEventListener('pointerup', this.onPointerUp)
        this.element.removeEventListener('pointercancel', this.onPointerUp)
        this.tracks.clear()
    }

    // Closes the frame: the next segment starts where each pointer is now. Removes lifted pointers.
    endFrame() {
        for (const track of this.tracks.values()) {
            if (track.released) this.tracks.delete(track.id)
            else track.prev.copy(track.curr)
        }
    }

    // Arrow functions: `this` stays the class, and the same reference works in removeEventListener
    private onPointerDown = (event: PointerEvent) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return // left button only

        // Events of this pointer keep coming here even outside the canvas, until it is lifted
        this.element.setPointerCapture(event.pointerId)

        const position = this.toNDC(event, new THREE.Vector2())
        this.tracks.set(event.pointerId, {
            id: event.pointerId,
            type: event.pointerType,
            prev: position.clone(),
            curr: position,
            released: false,
        })
    }

    private onPointerMove = (event: PointerEvent) => {
        const track = this.tracks.get(event.pointerId)
        if (!track || track.released) return // not pressed: hovering does not wipe

        this.toNDC(event, track.curr)
    }

    // pointerup and pointercancel (the system takes over the touch: notification, gesture...)
    private onPointerUp = (event: PointerEvent) => {
        const track = this.tracks.get(event.pointerId)
        if (!track) return

        this.toNDC(event, track.curr)
        track.released = true // not deleted now: a quick tap (down + up in the same frame) would be lost
    }

    private toNDC(event: PointerEvent, out: THREE.Vector2) {
        const rect = this.element.getBoundingClientRect()

        return out.set(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1, // screen y goes down, NDC y goes up
        )
    }
}
