import { Canvas } from '@react-three/fiber'
import { Experience } from './scene/Experience.tsx'
import { createRenderer } from './three/createRenderer.ts' 
import { CAMERA_FOV, EYE_HEIGHT } from './config/camera.ts'
import { Suspense, useCallback, useState } from 'react'
import { Loader } from './ui/Loader.tsx'
import { Overlay } from './ui/Overlay.tsx'

export function App() {
  const [sceneReady, setSceneReady] = useState(false)
  const [loaderDone, setLoaderDone] = useState(false)

  const handleReady = useCallback(() => setSceneReady(true), [])
  const handleLoaderDone = useCallback(() => setLoaderDone(true), [])

  return (
    <>
      {!loaderDone && <Loader ready={sceneReady} onDone={handleLoaderDone} />}
      {loaderDone && <Overlay />}
      <Canvas
        gl={createRenderer}
        camera={{
          position: [0, EYE_HEIGHT, 2.78], // 2.78 is valid only for aspect of 16:9 so it must be recalculated
          fov: CAMERA_FOV
        }}
        dpr={[1, 1.5]}
      >
        <Suspense fallback={null}>
          <Experience onReady={handleReady} />
        </Suspense>
      </Canvas>
    </>
  )
}