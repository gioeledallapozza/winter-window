import * as THREE from 'three'
import { abs, color, float, mix, mx_noise_float, remap, smoothstep, time, uv, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial, type UniformNode } from "three/webgpu";
import { FLAMES } from '../config/fire';

export function createFlameMaterial(seed: number, fireIntensity: UniformNode<'float', number>) :  MeshBasicNodeMaterial
{
    const material = new MeshBasicNodeMaterial()
    material.transparent = true
    material.blending = THREE.AdditiveBlending
    material.depthWrite = false
    material.side = THREE.DoubleSide

    const p = uv()

    // Noise flowing upwards (differentiated by floor via a seed)
    const noiseCoord = vec3(
        p.x.mul(3.0),
        p.y.mul(4.0).sub(time.mul(2.5)),
        float(seed)
    );
    const n = mx_noise_float(noiseCoord);
    const x = remap(p.x, 0, 1, -1, 1)
    const distortedX = x.add(n.mul(0.3).mul(p.y))

    const width = mix(float(0.8), float(0.05), p.y) // The higher the y the smaller it is
    const mask = smoothstep(width, width.sub(0.3), abs(distortedX))

    const fadeBottom = smoothstep(float(0.0), float(0.1), p.y)
    const fadeTop = float(1.0).sub(p.y)

    const alpha = mask.mul(fadeBottom).mul(fadeTop)

    const coreColor = color(0xfff4c2); // white-yellow
    const midColor = color(0xff5500);  // orange
    const tipColor = color(0x550800);  // red

    // Yellow --> Orange
    const bottomToMid = mix(
        coreColor,
        midColor,
        smoothstep(float(0.0), float(0.45), p.y)
    );

    // Orange --> Red
    const flameColor = mix(
        bottomToMid,
        tipColor,
        smoothstep(float(0.45), float(1.0), p.y)
    );

    material.colorNode = flameColor
        .mul(alpha)
        .mul(fireIntensity)
        .mul(float(FLAMES.strength))

    return material;
}