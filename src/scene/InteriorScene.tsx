import * as THREE from "three"
import { createPortal, useFrame } from "@react-three/fiber"
import { useRef } from "react"
import { EYE_HEIGHT } from "../config"

export function InteriorScene({ scene }: {scene: THREE.Scene}) {
    const cubeRef = useRef<THREE.Mesh>(null)
    
    // Test useFrame to make a block rotate to check the renderTarget if works
    useFrame((_, delta) => {
        if (cubeRef.current != null)
            cubeRef.current.rotation.x += delta
    }, 0)
    
    // Mount the first parameter (meshes) into the second parameter (scene)
    return createPortal(
        <>
            {/* Lights */}
            <ambientLight intensity = { 1.0 }/>
            <directionalLight/>

            {/* Meshes */}
            <mesh ref = {cubeRef} position = { [0, EYE_HEIGHT, 0] }>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardNodeMaterial color="#e06b6b" />
            </mesh>

            <mesh position = { [1, EYE_HEIGHT, 0] }>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardNodeMaterial color="#22987b" />
            </mesh>

            <mesh position = { [-1, EYE_HEIGHT, 0] }>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardNodeMaterial color="#8800f8" />
            </mesh>
        </>
    , scene)
}