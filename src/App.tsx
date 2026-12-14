import { Canvas } from '@react-three/fiber'
import { Experience } from './scene/Experience.tsx'
import { createRenderer } from './three/createRenderer.ts' 
import { CAMERA_FOV, CAMERA_POSITION } from './config.ts'



export function App() {
  return (
    <Canvas
      gl={createRenderer}
      camera = {{ 
        position: CAMERA_POSITION,
        fov: CAMERA_FOV
      }}
      dpr={[1, 1.5]}
    >
      <Experience/>
    </Canvas>
  )
}