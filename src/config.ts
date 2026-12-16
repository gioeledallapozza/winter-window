import * as THREE from 'three'

// CAMERA SETTINGS
export const EYE_HEIGHT = 1.6 // Centre of the Window

export const CAMERA_TARGET = [0, EYE_HEIGHT, 0] as const

export const CAMERA_FOV = 35 

// WINDOW SETTING MAYBE TO REMOVE? Because we take it directly from blender
export const WINDOW_SIZE = { width: 1.8, height: 1.3 } as const
export const WINDOW_FRAME_DEPTH = 0.15 
export const WINDOW_GRID = [4,2] // Columns x Rows
export const VIEWPORT_FILL_RATIO = { desktop: 0.85, mobile: 1.50 } // 80%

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

export const MAX_DT = 0.05