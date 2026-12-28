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

### 2026-12-17 Blender room and assets
Started the room in Blender (room.blend kept outside git): walls, floor, fireplace with grate, logs and ash modelled by me. Downloaded and decimated CC0/CC-BY assets: sofa, console table, chess set, picture frame, wicker basket (Poly Haven), milk and cookies, stocking, wall shelf (Sketchfab). Credits tracked in CREDITS.md.
To do: christmas tree, garland, textures, window.

### 2026-12-18 Garland, textures and window
Christmas tree with alpha (MASK) needles and tinsel, lights split by colour so they can blink. Garland built from fir branches with Array on a curve + wire and bulbs with Curve modifier.
Textures (Poly Haven 2K, Bump only, real displacement broke the edges): wood_floor, painted_plaster_wall, red_bricks_04, old_stone_wall, wooden_panels boiserie up to 1 m, stone_brick_wall outside.
Window modelled: frame (inset + Solidify 0.10 + Bevel, cream paint over weathered wood), sill, glass with render off. Opening 1.8 × 1.3 m, camera (0, 1.6, 2.425).
To do: lightmap bake.

### 2026-12-20 Bake preparation
Scripts outside git in blender/scripts/: prepare_bake.py splits the objects into 3 atlases (Room, Tree, Exterior), creates the second UV "Lightmap", packs the islands and adds the BAKE_TARGET nodes. bake_all.py bakes in background without saving the .blend.
3 light modes, one lightmap each: ambient (world), fire, tree (bulb emission). Room and Tree are COMBINED (colour × light), Exterior is light only (colour from its texture).
Helper_FirePoint: empty at the base of the fire, for the flames in three.js.

### 2026-12-21 Lightmaps in the site
Bake done, export_glb.py (Interior.glb + Exterior.glb, both UVs, extras for the atlas name), lightmaps.py (EXR → sRGB PNG with a scale per image in lightmaps.json) and optimize.sh (gltf-transform explicit steps + toktx UASTC KTX2). Interior 18.9 → 4.1 MB.
Site: loaders (KTX2 singleton + meshopt), blenderContract.ts as single source of names, Lightmaps class loaded with React use() (module cache: same promise every render), lightNode(atlas) sums ambient/fire/tree × scale × intensity uniform. BakedMaterials: bulbs emissive, alpha masks, one shared material per atlas, Exterior map × light. originalMaterial in userData because StrictMode applies twice.
FireFlicker (3 sines, squared, stronger near the fire + sway), TreeBlink (sine), flames: TSL planes with additive blending, upward noise, colour gradient, same fire uniform as the light.
4096 test: much more detail (lightmap contains the colour). Full 4096 / 128 samples bake overnight.
To do: glass realism (blur behind the condensation, drops, reflection), lightmap resolution per device, bulb intensity.

### 2026-12-22 Water and Fog
Committed public/models (GLBs + KTX2 lightmaps at 4096/2048/1024, ~81 MB) and @vitejs/plugin-basic-ssl: WebGPU needs a secure context, so the phone on the LAN needs HTTPS.
Blur under the condensation: pyramid of 3 gaussianBlur nodes, each one blurs the previous level at half resolution. fog = smoothstep(fogStart, fogEnd, humidity), lod = fog × 3, chain of mixes with clamp(lod − n) weights, so only two neighbouring levels are blended (no double image). Over it: free bloom (+ blur3 × glow), a light veil (mix towards veilColor) and desaturation, all × fog.
GlassMaterial class + config/glass.ts with the starting values of the uniforms. Each gaussianBlur node owns two render targets: created in the constructor (never inside a Fn, three can build the shader more than once) and disposed.
Micro drops: glass UV with the aspect × cells, floor = cell, fract = position in the cell, mx_cell_noise_float(vec3(cell, seed)) for centre, radius and presence. Radius pow(2.5) (many small, few big) × fog (drops grow while the glass fogs up again). Inside the drop the sharp interior read against toEdge (a small lens, upside down) with a dark rim. 3 layers with non multiple cell counts hide the grid, edge one pixel wide with fwidth.
Water pushed by the finger: G channel of the simulation. band = mask × (1 − mask) × 4 on the brush edge, deposit × the humidity before the wipe (no water behind the finger, where the glass is already clean), slow evaporation, the brush centre removes the old water. In the glass the gradient of the water (4 samples) bends the sharp interior across the ridge. Brush edge made irregular with a fine noise on the distance.
Refactoring of GlassMaterial and Condensation into methods (shape / color / composition) done with Claude, logic mine: to declare in the credits.
Phone (Motorola): smooth. But the fire and the tree are not visible: on a narrow portrait screen the camera moves back to fit the window, and from far away the view through the window narrows on the centre of the room (fill ratio 1.0 is not enough).
To do: mobile framing (keep the camera distance, widen the FOV), variable drop density, thinner water ridge, commit.

### 2026-12-23 Snow
created Snow.ts a class that manages a spriteNodeMaterial, has a public Sprite() variable to add it to the scene in exteriorScene.
The count is depended on the width of the screen so on mobile we lower it. It use instancedIndex to calculating at runtime the number of flakes. 

### 2026-12-25 Frost
New Frost class (materials/glass/Frost.ts + config/glass/frost.ts). One "cold" map from the distance to the frame.
Pattern: ridged noise, 1 − abs(noise × 2) raised to frostSharpness, 4 octaves (each twice finer and half weaker), with a domain warp (the point moved by a slow noise) so the veins bend like feathers instead of random lines. frost = smoothstep(1 − cold, 1 − cold + frostSoftness, pattern): near the frame everything passes, halfway only the veins, in the centre nothing. Plus a thin irregular strip right on the frame.
Colour: the room light behind it (blur3 × frostBacklight) plus a cold ambient tint, on top of every layer. Cream in front of the fire, grey-blue in front of the dark corners.
Tried clear ice spots between frost and condensation (sharp room through a wobbly lens with a light rim): not readable, and they took space from the finger wipe. Removed.
Phone (Motorola): smooth.
To do: big drops sliding with trails, fresnel reflection, cold tint, commit.

### 2026-12-27 Sliding drops simulation
Refactored micro-drops out of GlassMaterial into materials/glass/Drops.ts + config/glass/drops.ts (matching Frost).
First tried procedural GPU sliding drops (stateless column grid), but without state drops couldn't be wiped by the finger, spawn from the pushed water ridge, or respect freshly wiped areas.
Switched to DropSimulation.ts: up to 250 drops simulated on CPU (coalescence via area sum √(r₁² + r₂²), growth, stick-slip pauses, trail droplets, finger wipe/spawn, plus a 16×12 humidity grid so drops only grow/spawn where condensation exists). CPU handles ~200 interactive drops in <0.05 ms and avoids parallel coalescence/dynamic allocation issues on GPU + WebGL2 fallback; all pixel work stays on GPU.
Rendered in a single InstancedMesh draw call to a 1024 RenderTarget with MaxEquation blending (R = parabolic dome 1 − r² for linear lens gradient, G = moving mask that clears Condensation). Fixed Y-flip on Motorola: Three's WebGPURenderer normalizes RenderTarget sampling to top-down UV on both WebGPU and WebGL2, so 1 − drop.y applies on both backends.
Refactoring of Drops and bugfix/tuning on DropSimulation done with AI support: to declare in the credits.
To do: loader/intro screen, snow on the sill, quick ambient audio, credits page, final polish.

### 2026-12-28 Loader, hint and credits
Added atmospheric full-screen Loader (THREE.DefaultLoadingManager monotonic progress up to 95%, then waits 2 rendered WebGPU frames via Experience onReady before hitting 100% and fading out).
Added Overlay with "Wipe the glass" hint (fades out on first pointerdown) and a discrete Credits button/modal listing all 3D assets, Poly Haven textures and AI disclosure (synced with CREDITS.md). Updated page title and meta description.
Project feature-complete and ready for final submission.
