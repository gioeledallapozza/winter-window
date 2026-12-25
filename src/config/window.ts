// WINDOW SETTING contract with blender
export const WINDOW_SIZE = { width: 1.8, height: 1.3 } as const
export const WINDOW_FRAME_DEPTH = 0.10 
export const VIEWPORT_FILL_RATIO = { desktop: 1.0, mobile: 1.0 } // 80%
export const GLASS_Z = -0.01


  // HARDCODED taken directly from blender. If the model changes please change values
export const WINDOW_PANES = [
        [-0.81, -0.03, -0.56, 0.20], 
        [0.03, 0.81, -0.56, 0.20],     
        [-0.825, -0.435, 0.245, 0.575],
        [-0.405, -0.015, 0.245, 0.575],
        [0.015, 0.405, 0.245, 0.575],
        [0.435, 0.825, 0.245, 0.575],  
    ] as const