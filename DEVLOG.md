# Devlog

### 13/12/2026
Project creation, git hub repo, vercel connections. Basic Scene with WebGPURenderer, custom domain

### 14/12/2026
Created basic scene setup: InteriorScene (with a placeholder cubes simulating the room), ExteriorScene with a mesh with glassMaterial (hardcoded). Experience.tsx manages the render of the interiorScene passing the renderTarget Texture to the ExteriorScene.  To do: decide the right settings for the camera (in the config.ts file)

### 2026-12-15 Final camera and Responsive Layout
window sizes (1.0 × 1.4 m, grid 2 × 3, depth 0.15 m). implemented getCameraDistance(viewportAspect). Aligned glass and scene with EYE_Height (1.6). FOV 35°. Values ready for blender.
Condensation.ts with ping pong logic for shader. (To separate in PingPong.ts in future)

### 2026-12-15 Condensation v1, PingPong and Pointers
Window resized because it was too small on desktop: 1.8 × 1.3 m, grid 4 × 2, fill ratio 0.85 on desktop.
PingPong.ts in simulation/: two render targets + one TextureNode whose .value changes on every swap, step(renderer, material) draws the quad and swaps. Condensation.ts now uses it, it only has the shader (segment brush) and the uniforms.
Fixed a bug: the glass used texture(condensation.texture), a second node fixed on texture A, so every other frame it showed the old state. Now the glass reads condensation.textureNode directly (same node of the simulation).
Condensation(resolution, glassAspect): long side = resolution, brush aspect = real glass aspect. Circles were ovals after the resize because width and height were swapped.
Input: pointers.ts (native pointer events on the canvas, one track per pointerId, NDC, setPointerCapture, endFrame()) and screenToGlassUV.ts (camera ray → glass plane → UV). Experience converts NDC → glass UV and passes the strokes to the condensation. Wipes only while pressed (mouse and touch).
StrictMode: accepted. In dev cleanup disposes and then reuses the same object, works because three recreates GPU resources. Our dispose() must never make the object unusable.
To do: multiple fingers in the shader (MAX_STROKES), brush radius in screen pixels (bigger for touch), regrowth with noise.

### 2026-12-16 Condensation regrowth
Condensation comes back: increase = vel × dt × (1 − humidity) × (0.3 + 4-neighbor average) × noise, applied before the brush mask. Edges refog first, 3D Perlin noise (uv, slow time) for irregular patches.
dt from useFrame, clamped with MAX_DT. Not TSL deltaTime: it updates on every render() call (3 per frame), not once per frame.
To do: 8 neighbors against the rhombus shape, bands near the edges, tune timings (visible in 2-3 s, full in 15-30 s).
