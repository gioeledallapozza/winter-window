import * as THREE from 'three'
import { CAMERA_FOV } from '../config/camera'
import { VIEWPORT_FILL_RATIO, WINDOW_SIZE } from '../config/window'

/**
 * gets the camera distance from the window based on the aspect ratio of the device. 
 * use viewport_fill_ratio to decide how much of the screen to cover
 */
export function getCameraDistance(viewportAspect: number){ //accept
    
    const fovRad = THREE.MathUtils.degToRad(CAMERA_FOV)
    const tanHalfFov = Math.tan(fovRad / 2)
    
    // Calculate the distance as if the window were 1.75 tall (1.4 / 0.8).
    const frustumDesktopHeight = WINDOW_SIZE.height / VIEWPORT_FILL_RATIO.desktop //80%

    const dVertical = frustumDesktopHeight / (2 * tanHalfFov)


    // Calculate the distance as if the window were ~1.05m wide (1 / 0.95)
    const frustumWidth = WINDOW_SIZE.width / VIEWPORT_FILL_RATIO.mobile //95%

    const frustumMobileHeight = frustumWidth / viewportAspect

    const dHorizontal = frustumMobileHeight / (2 * tanHalfFov)


    return Math.max(dVertical, dHorizontal)

}