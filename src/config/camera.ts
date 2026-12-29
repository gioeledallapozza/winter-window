// CAMERA SETTINGS
export const EYE_HEIGHT = 1.6 // Centre of the Window

export const CAMERA_TARGET = [0, EYE_HEIGHT, 0] as const

export const CAMERA_FOV = 35 

export const CAMERA_RIG = {
  maxZoom: 0.85,
  zoomSpeed: 0.001,
  panRangeBase: { x: 0.22, y: 0.14 },
  panRangeZoomed: { x: 0.55, y: 0.35 },
  panSpeed: 0.002,
  parallax: 0.03,
  lookAtFollow: 0.65,
  damping: 6,
} as const