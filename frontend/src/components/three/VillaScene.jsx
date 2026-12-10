/**
 * VillaScene — procedural 3D luxury villa used as the login hero backdrop.
 * Purely decorative: no data, no auth. Loaded lazily by <VillaHero />.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'

const NAVY = '#101D35'
const ORANGE = '#FF8A24'

const Box = ({
  pos,
  size,
  color,
  rough = 0.7,
  metal = 0,
  emissive,
  emissiveIntensity = 0,
  opacity = 1,
}) => (
  <mesh position={pos} castShadow receiveShadow>
    <boxGeometry args={size} />
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={metal}
      emissive={emissive || '#000'}
      emissiveIntensity={emissiveIntensity}
      transparent={opacity < 1}
      opacity={opacity}
    />
  </mesh>
)

const Tree = ({ x, z, s = 1 }) => {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.6 + x) * 0.015
  })
  return (
    <group ref={ref} position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 0.7, 6]} />
        <meshStandardMaterial color="#5b4636" roughness={1} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <icosahedronGeometry args={[0.65, 1]} />
        <meshStandardMaterial color="#3f7d4e" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.2, 1.6, 0.1]} castShadow>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial color="#4f9560" roughness={0.9} flatShading />
      </mesh>
    </group>
  )
}

const Gate = () => {
  const arm = useRef()
  useFrame(({ clock }) => {
    // slow open/close cycle of the entrance barrier
    const k = (Math.sin(clock.elapsedTime * 0.35) + 1) / 2
    if (arm.current) arm.current.rotation.z = k * 1.1
  })
  return (
    <group position={[-2.6, 0.55, 2.7]}>
      <group ref={arm} position={[0.14, 0, 0]}>
        <mesh position={[0.45, 0, 0]} castShadow>
          <boxGeometry args={[0.9, 0.07, 0.07]} />
          <meshStandardMaterial color={ORANGE} roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}

const Villa = () => (
  <group>
    {/* podium */}
    <Box pos={[0, 0.06, 0]} size={[6.4, 0.12, 4.2]} color="#e9e3da" />
    {/* ground floor */}
    <Box pos={[-0.6, 0.72, 0]} size={[4.2, 1.2, 2.8]} color="#f4efe8" />
    <Box
      pos={[-0.6, 0.72, 1.41]}
      size={[3.4, 0.95, 0.04]}
      color="#9fd3ff"
      metal={0.9}
      rough={0.1}
      opacity={0.75}
    />
    <Box pos={[-0.6, 0.72, 1.43]} size={[3.5, 0.03, 0.03]} color={NAVY} />
    {/* upper floor, cantilevered */}
    <Box pos={[0.5, 1.95, 0.2]} size={[4.6, 1.15, 2.6]} color="#ffffff" />
    <Box
      pos={[0.5, 1.95, 1.51]}
      size={[3.8, 0.85, 0.04]}
      color="#bfe3ff"
      metal={0.9}
      rough={0.1}
      opacity={0.7}
    />
    {/* warm interior glow */}
    <Box
      pos={[0.5, 1.95, 1.2]}
      size={[3.4, 0.7, 0.2]}
      color={ORANGE}
      emissive={ORANGE}
      emissiveIntensity={0.55}
      opacity={0.35}
    />
    {/* roof slabs */}
    <Box pos={[0.5, 2.62, 0.2]} size={[5.0, 0.12, 3.0]} color={NAVY} rough={0.5} />
    <Box pos={[-0.6, 1.38, 0]} size={[4.6, 0.1, 3.1]} color={NAVY} rough={0.5} />
    {/* feature wall */}
    <Box pos={[2.6, 0.95, 0.3]} size={[0.35, 1.7, 2.2]} color={ORANGE} rough={0.55} />
    {/* gate pillars */}
    <Box pos={[-2.6, 0.45, 2.7]} size={[0.28, 0.9, 0.28]} color={NAVY} />
    <Box pos={[-1.7, 0.45, 2.7]} size={[0.28, 0.9, 0.28]} color={NAVY} />
    <Box
      pos={[-2.6, 0.95, 2.7]}
      size={[0.2, 0.1, 0.2]}
      color={ORANGE}
      emissive={ORANGE}
      emissiveIntensity={1.2}
    />
    <Box
      pos={[-1.7, 0.95, 2.7]}
      size={[0.2, 0.1, 0.2]}
      color={ORANGE}
      emissive={ORANGE}
      emissiveIntensity={1.2}
    />
  </group>
)

const Pool = () => (
  <group position={[2.1, 0, 2.2]}>
    <Box pos={[0, 0.02, 0]} size={[2.8, 0.06, 1.4]} color="#efe9df" />
    <mesh position={[0, 0.07, 0]} receiveShadow>
      <boxGeometry args={[2.4, 0.04, 1.0]} />
      <meshStandardMaterial
        color="#38b6d8"
        roughness={0.1}
        metalness={0.4}
        emissive="#1c8bb0"
        emissiveIntensity={0.4}
      />
    </mesh>
  </group>
)

const Floaters = () => {
  const refs = useRef([])
  const items = useMemo(
    () => [
      { p: [-3.6, 3.2, 0.5], s: 0.34, c: ORANGE },
      { p: [3.9, 3.6, -0.6], s: 0.26, c: '#ffffff' },
      { p: [-1.2, 4.0, -1.5], s: 0.2, c: ORANGE },
      { p: [4.3, 2.2, 1.8], s: 0.22, c: '#9fd3ff' },
    ],
    [],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    refs.current.forEach((m, i) => {
      if (!m) return
      m.position.y = items[i].p[1] + Math.sin(t * 0.7 + i * 1.7) * 0.18
      m.rotation.x = t * 0.25 + i
      m.rotation.y = t * 0.3 + i
    })
  })
  return items.map((it, i) => (
    <mesh key={i} ref={(el) => (refs.current[i] = el)} position={it.p} castShadow>
      <octahedronGeometry args={[it.s, 0]} />
      <meshStandardMaterial
        color={it.c}
        roughness={0.25}
        metalness={0.5}
        transparent
        opacity={0.85}
      />
    </mesh>
  ))
}

/** Slow cinematic orbit plus mouse-follow parallax. */
const CameraRig = ({ animate }) => {
  useFrame(({ camera, pointer, clock }) => {
    const t = animate ? clock.elapsedTime : 0
    const ang = 0.55 + Math.sin(t * 0.12) * 0.28 + pointer.x * 0.18
    const r = 19
    const tx = Math.sin(ang) * r
    const tz = Math.cos(ang) * r
    const ty = 7.5 + pointer.y * 0.6
    camera.position.x += (tx - camera.position.x) * 0.04
    camera.position.y += (ty - camera.position.y) * 0.04
    camera.position.z += (tz - camera.position.z) * 0.04
    camera.lookAt(0.6, 4.2, 0.6)
  })
  return null
}

const usePageVisible = () => {
  const [v, setV] = useState(() => !document.hidden)
  useEffect(() => {
    const h = () => setV(!document.hidden)
    document.addEventListener('visibilitychange', h)
    return () => document.removeEventListener('visibilitychange', h)
  }, [])
  return v
}

const VillaScene = ({ lite = false, reducedMotion = false }) => {
  const visible = usePageVisible()
  return (
    <Canvas
      shadows={!lite}
      dpr={lite ? 1 : [1, 1.75]}
      frameloop={reducedMotion || !visible ? 'demand' : 'always'}
      camera={{ position: [9, 7.5, 14], fov: 34 }}
      gl={{ antialias: !lite, powerPreference: 'high-performance', alpha: true }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden="true"
    >
      <fog attach="fog" args={['#0D1B35', 20, 36]} />
      <ambientLight intensity={0.55} color="#cfd9ff" />
      <directionalLight
        position={[6, 9, 5]}
        intensity={1.6}
        color="#ffd9b0"
        castShadow={!lite}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
      />
      <pointLight position={[1, 2.2, 3]} intensity={6} color={ORANGE} distance={8} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[13, 48]} />
        <meshStandardMaterial color="#2c5a3d" roughness={1} />
      </mesh>
      <Villa />
      <Pool />
      <Gate />
      {[
        [-4.2, -1.5, 1.2],
        [-3.4, 2.4, 0.9],
        [4.6, -1.8, 1.1],
        [-5.5, 0.3, 1.3],
        [5.4, 1.2, 0.9],
        [0.5, -3.2, 1.0],
        [-2.2, -3.6, 1.2],
      ].map(([x, z, s], i) => (
        <Tree key={i} x={x} z={z} s={s} />
      ))}
      {!lite && <Floaters />}
      <CameraRig animate={!reducedMotion} />
    </Canvas>
  )
}

export default VillaScene
