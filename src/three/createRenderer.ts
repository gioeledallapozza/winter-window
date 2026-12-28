import { WebGPURenderer, AgXToneMapping, type WebGPURendererParameters } from 'three/webgpu'

export const createRenderer = async (defaultProps: unknown) => {
  const renderer = new WebGPURenderer({
    ...(defaultProps as WebGPURendererParameters),
    antialias: true,
    // forceWebGL: true
  })
  //Lightmaps works for agxToneMapping
  renderer.toneMapping = AgXToneMapping
  renderer.toneMappingExposure = 1.0

  await renderer.init()

  // console.log(renderer.backend)
  return renderer
}
