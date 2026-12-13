import { Canvas } from '@react-three/fiber'
import { WebGPURenderer, type WebGPURendererParameters } from 'three/webgpu'

export function App() {
  return (
    <Canvas
      gl={async (defaultProps) => {
        const renderer = new WebGPURenderer({
          ...(defaultProps as WebGPURendererParameters),
          antialias: true,
        })
        await renderer.init()
        return renderer
      }}
      camera = {{ 
        position: [0, 0, 4],
        fov: 45
      }}
    >
      <mesh position = { [0, 0, 0] }>
        <boxGeometry attach="geometry" args={[1, 1, 1]} />
        <meshBasicNodeMaterial attach="material" color="#e06b6b" />
      </mesh>
    </Canvas>
  )
}