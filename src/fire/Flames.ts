import * as THREE from 'three'
import { FLAMES } from '../config/fire';
import { createFlameMaterial } from './FlameMaterial';
import type { UniformNode } from 'three/webgpu';

const FLAME_VARIANTS = [
  { seed: 0.0, scaleY: 0.92, offsetX: -0.025, rotJitter: -0.09 },
  { seed: 3.7, scaleY: 1.15, offsetX: 0.02, rotJitter: 0.07 },
  { seed: 8.1, scaleY: 1.05, offsetX: -0.015, rotJitter: -0.04 },
  { seed: 14.3, scaleY: 0.85, offsetX: 0.03, rotJitter: 0.1 },
] as const;

export class Flames
{
    public readonly group: THREE.Group
    private readonly geometry: THREE.PlaneGeometry;
    private readonly materials: THREE.Material[] = [];

    constructor(fireIntensity: UniformNode<"float", number>)
    {
        this.group = new THREE.Group()
        this.geometry = new THREE.PlaneGeometry(FLAMES.width, FLAMES.height)
        this.geometry.translate(0, FLAMES.height / 2, 0);

        for(let i = 0; i < FLAMES.count; i++)
        {
            const variant = FLAME_VARIANTS[i % FLAME_VARIANTS.length];
            const material = createFlameMaterial(variant.seed, fireIntensity)
            this.materials.push(material)

            const mesh = new THREE.Mesh(this.geometry, material)

            const t = FLAMES.count > 1 ? i / (FLAMES.count - 1) - 0.5 : 0;
            mesh.position.z = t * FLAMES.spread;
            mesh.position.x = variant.offsetX;
            mesh.scale.y = variant.scaleY;

            mesh.rotation.y = FLAMES.facing + variant.rotJitter;

            this.group.add(mesh);
        }
    }

    public dispose()
    {
        this.geometry.dispose();
        for (const material of this.materials) {
            material.dispose();
        }
        this.materials.length = 0;
    }
}