import * as THREE from 'three'
import { CAMERA_FOV } from '../config/camera'
import { VIEWPORT_FILL_RATIO, WINDOW_SIZE } from '../config/window'

/**
 * Fixed camera distance based on desktop vertical framing.
 */
export function getCameraDistance(): number {
    const fovRad = THREE.MathUtils.degToRad(CAMERA_FOV)
    const tanHalfFov = Math.tan(fovRad / 2)

    const frustumDesktopHeight = WINDOW_SIZE.height / VIEWPORT_FILL_RATIO.desktop
    const dVertical = frustumDesktopHeight / (2 * tanHalfFov)

    return dVertical
}

/**
 * Calculates the vertical FOV needed so the window always fits horizontally
 * while keeping the camera at the fixed desktop distance.
 */
export function getCameraFov(viewportAspect: number): number {
    const d = getCameraDistance()
    const visibleWidth = WINDOW_SIZE.width / VIEWPORT_FILL_RATIO.mobile

    const tanHalfFov = visibleWidth / (2 * d * viewportAspect)
    const fovRad = 2 * Math.atan(tanHalfFov)
    const fovDeg = THREE.MathUtils.radToDeg(fovRad)

    return Math.max(CAMERA_FOV, fovDeg)
}