import { extend, type ThreeElement } from '@react-three/fiber'
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu'

extend({
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
})

declare module '@react-three/fiber' {
  interface ThreeElements {
    meshBasicNodeMaterial: ThreeElement<typeof MeshBasicNodeMaterial>
    meshStandardNodeMaterial: ThreeElement<typeof MeshStandardNodeMaterial>
  }
}