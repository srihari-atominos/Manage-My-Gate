/**
 * Hero3D Component
 * Premium 3D villa scene for NAHOM dashboard
 * Lightweight, responsive, with fallback support
 */

import React, { Suspense, useRef, useEffect, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, OrbitControls, Lightformer } from '@react-three/drei'
import * as THREE from 'three'

/**
 * 3D Villa Geometry Component
 * Creates a modern geometric villa silhouette
 */
function VillaGeometry() {
  const groupRef = useRef(null)
  const [isHovering, setIsHovering] = useState(false)

  // Animate villa on mount and hover
  useFrame(({ clock }) => {
    if (groupRef.current) {
      // Subtle floating animation
      groupRef.current.position.y = Math.sin(clock.elapsedTime * 0.5) * 0.1

      // Slight rotation on hover
      if (isHovering) {
        groupRef.current.rotation.y += 0.01
      } else {
        groupRef.current.rotation.y *= 0.95 // Smooth return to original rotation
      }
    }
  })

  return (
    <group
      ref={groupRef}
      onPointerEnter={() => setIsHovering(true)}
      onPointerLeave={() => setIsHovering(false)}
    >
      {/* Main villa structure */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[2, 1.5, 2]} />
        <meshStandardMaterial color="var(--nahom-text)" metalness={0.3} roughness={0.6} />
      </mesh>

      {/* Roof */}
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <coneGeometry args={[2.2, 0.8, 4]} />
        <meshStandardMaterial color="var(--nahom-primary)" metalness={0.2} roughness={0.5} />
      </mesh>

      {/* Door */}
      <mesh position={[0, -0.3, 1.01]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 1, 0.1]} />
        <meshStandardMaterial color="var(--nahom-primary)" metalness={0.4} roughness={0.3} />
      </mesh>

      {/* Windows */}
      {[
        [-0.6, 0.3, 1.01],
        [0.6, 0.3, 1.01],
        [-0.6, 0.3, -1.01],
        [0.6, 0.3, -1.01],
      ].map((position, idx) => (
        <mesh key={idx} position={position} castShadow receiveShadow>
          <boxGeometry args={[0.4, 0.4, 0.05]} />
          <meshStandardMaterial
            color="#FFE5CC"
            metalness={0.1}
            roughness={0.8}
            emissive="#FF8A24"
            emissiveIntensity={0.2}
          />
        </mesh>
      ))}

      {/* Floating geometric elements */}
      <FloatingGeometry />
    </group>
  )
}

/**
 * Floating geometric shapes for visual interest
 */
function FloatingGeometry() {
  const ref1 = useRef(null)
  const ref2 = useRef(null)
  const ref3 = useRef(null)

  useFrame(({ clock }) => {
    if (ref1.current) {
      ref1.current.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.5
      ref1.current.position.x = Math.cos(clock.elapsedTime * 0.6) * 0.5
    }
    if (ref2.current) {
      ref2.current.position.y = Math.cos(clock.elapsedTime * 0.7) * 0.5
      ref2.current.position.z = Math.sin(clock.elapsedTime * 0.5) * 0.5
    }
    if (ref3.current) {
      ref3.current.rotation.x += 0.001
      ref3.current.rotation.y += 0.002
      ref3.current.position.y = Math.sin(clock.elapsedTime * 0.9) * 0.5
    }
  })

  return (
    <>
      {/* Floating sphere */}
      <mesh ref={ref1} position={[-2.5, 0.5, 0.5]}>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshStandardMaterial
          color="var(--nahom-primary)"
          metalness={0.6}
          roughness={0.2}
          emissive="#FF7A3D"
          emissiveIntensity={0.3}
        />
      </mesh>

      {/* Floating octahedron */}
      <mesh ref={ref2} position={[2.5, 1, 0.5]}>
        <octahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial
          color="#172B4D"
          metalness={0.4}
          roughness={0.4}
          emissive="#FF8A24"
          emissiveIntensity={0.15}
        />
      </mesh>

      {/* Floating cube */}
      <mesh ref={ref3} position={[0, 2.5, -1.5]}>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial
          color="var(--nahom-primary)"
          metalness={0.5}
          roughness={0.3}
          emissive="#FF8A24"
          emissiveIntensity={0.25}
        />
      </mesh>
    </>
  )
}

/**
 * Lighting setup for premium 3D scene
 */
function SceneLighting() {
  return (
    <>
      {/* Ambient light for overall illumination */}
      <ambientLight intensity={0.6} color="#FFFFFF" />

      {/* Main key light */}
      <directionalLight
        position={[5, 8, 5]}
        intensity={1.2}
        color="#FFE5CC"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />

      {/* Fill light (orange accent) */}
      <pointLight position={[-5, 3, 2]} intensity={0.8} color="var(--nahom-primary)" />

      {/* Back light for depth */}
      <pointLight position={[0, 2, -8]} intensity={0.6} color="#172B4D" />
    </>
  )
}

/**
 * Camera controller with auto-rotation
 */
function CameraController() {
  const { camera } = useThree()
  const controlsRef = useRef(null)

  useFrame(() => {
    if (controlsRef.current) {
      // Subtle auto-rotation when not interacting
      controlsRef.current.autoRotate = true
    }
  })

  return (
    <>
      <PerspectiveCamera makeDefault position={[3.5, 2.5, 3.5]} fov={50} far={1000} />
      <OrbitControls
        ref={controlsRef}
        autoRotate
        autoRotateSpeed={2}
        enableDamping
        dampingFactor={0.08}
        enableZoom={false}
        enablePan={false}
      />
    </>
  )
}

/**
 * Error Boundary for 3D scene
 */
function SceneError() {
  return (
    <div
      className="d-flex align-items-center justify-content-center"
      style={{
        width: '100%',
        height: '400px',
        background: 'linear-gradient(135deg, var(--nahom-primary-tint) 0%, #FFF3E6 100%)',
        borderRadius: 'var(--nahom-radius-xl)',
      }}
    >
      <div className="text-center">
        <h3 style={{ color: 'var(--nahom-heading)' }}>3D Experience Unavailable</h3>
        <p style={{ color: 'var(--nahom-gray-600)' }}>WebGL not supported in your browser</p>
      </div>
    </div>
  )
}

/**
 * Main Hero3D Component
 * Renders interactive 3D villa scene with fallback
 */
export function Hero3D() {
  const [isWebGLSupported, setIsWebGLSupported] = useState(true)

  useEffect(() => {
    // Check WebGL support
    try {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      if (!gl) {
        setIsWebGLSupported(false)
      }
    } catch (e) {
      setIsWebGLSupported(false)
    }
  }, [])

  if (!isWebGLSupported) {
    return <SceneError />
  }

  return (
    <div
      style={{
        width: '100%',
        height: '400px',
        borderRadius: 'var(--nahom-radius-xl)',
        overflow: 'hidden',
        boxShadow: 'var(--nahom-shadow-lg)',
        background: 'linear-gradient(135deg, var(--nahom-surface) 0%, #FFF7F4 100%)',
      }}
    >
      <Suspense fallback={<SceneError />}>
        <Canvas
          shadows
          gl={{
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: true,
          }}
        >
          <color attach="background" args={['#FFFFFF']} />

          <SceneLighting />
          <CameraController />

          {/* Villa scene */}
          <VillaGeometry />

          {/* Environment reflections (subtle) */}
          <Lightformer
            intensity={0.75}
            color="var(--nahom-primary)"
            position={[10, 5, 0]}
            scale={[100, 100, 1]}
          />
        </Canvas>
      </Suspense>
    </div>
  )
}

export default Hero3D
