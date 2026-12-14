import { WebGPURenderer, type WebGPURendererParameters } from 'three/webgpu'

export const createRenderer = async (defaultProps: unknown) => {
  const renderer = new WebGPURenderer({
    ...(defaultProps as WebGPURendererParameters),
    antialias: true,
  })
  await renderer.init()
  return renderer
}
