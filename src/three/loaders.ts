import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { WebGPURenderer } from 'three/webgpu'
import { ASSETS } from '../config/assets'

let ktx2Loader: KTX2Loader | null = null

// Only one loader per application. Singleton
export function getKTX2Loader(renderer: WebGPURenderer): KTX2Loader {
  if (ktx2Loader === null) {
    ktx2Loader = new KTX2Loader()
      .setTranscoderPath(ASSETS.basisTranscoder)
      .detectSupport(renderer)   // Reveals the GPU support 
  }
  return ktx2Loader
}

// To use as third argoumnet useLoader(GLTFLoader, url, ...)
export function configureGLTFLoader(renderer: WebGPURenderer) {
  return (loader: GLTFLoader) => {
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.setKTX2Loader(getKTX2Loader(renderer))
  }
}

// How to use it example:
// const gl = useThree((state) => state.gl) as unknown as WebGPURenderer
// const gltf = useLoader(GLTFLoader, ASSETS.interiorGlb, configureGLTFLoader(gl))