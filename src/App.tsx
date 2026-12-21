import { Canvas } from '@react-three/fiber'
import { Experience } from './scene/Experience.tsx'
import { createRenderer } from './three/createRenderer.ts' 
import { CAMERA_FOV, EYE_HEIGHT } from './config/camera.ts'
import { Suspense } from 'react'

export function App() {
  return (
    <Canvas
      gl={createRenderer}
      camera = {{ 
        position: [0, EYE_HEIGHT, 2.78], //2.78 is valid only for aspect of 16:9 so it must be recalculated
        fov: CAMERA_FOV
      }}
      dpr={[1, 1.5]}
    >
      {/* To make a laoder */}
      <Suspense fallback={null}> 
        <Experience/>
      </Suspense>
    </Canvas>
  )
}