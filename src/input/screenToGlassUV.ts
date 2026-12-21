import * as THREE from 'three'
import { EYE_HEIGHT } from '../config/camera.ts'
import { GLASS_Z, WINDOW_SIZE } from '../config/window.ts'

// The glass is a plane at z = 0, facing the camera (+z), centered at (0, EYE_HEIGHT)
const glassPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -GLASS_Z) //z + constant = 0, so z = -constant:

// Reused on every call: no allocations per frame
const raycaster = new THREE.Raycaster()
const hit = new THREE.Vector3()

/**
 * From a screen point in NDC ([-1, 1]) to the glass UV ([0, 1] on the glass, < 0 or > 1 outside it).
 * Not a simple ndc * 0.5 + 0.5: the glass does not fill the screen and the ratio depends on camera and aspect.
 * Camera ray → intersection with the glass plane → point in meters → UV.
 */
export function screenToGlassUV(ndc: THREE.Vector2, camera: THREE.Camera, out: THREE.Vector2) {
    raycaster.setFromCamera(ndc, camera)

    // The ray does not hit the plane (camera parallel to it or behind it): point out of reach
    if (!raycaster.ray.intersectPlane(glassPlane, hit)) return out.set(-10, -10)

    return out.set(
        hit.x / WINDOW_SIZE.width + 0.5,
        (hit.y - EYE_HEIGHT) / WINDOW_SIZE.height + 0.5,
    )
}
