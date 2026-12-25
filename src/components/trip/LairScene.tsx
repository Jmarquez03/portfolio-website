import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'

import { ORBS, type OrbId } from './orbs'

const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => (
  <meshStandardMaterial color={color} flatShading roughness={0.85} {...extra} />
)

/** The wizard, sitting behind the monitor, typing. Low poly, built from primitives. */
function Wizard({ typing }: { typing: React.RefObject<number> }) {
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const k = typing.current ?? 0
    // each hand strikes at its own rhythm, faster while a line is being typed
    const w = 9 + 6 * k
    if (left.current) left.current.rotation.x = 0.32 + Math.sin(t * w) * 0.1 * (0.3 + k)
    if (right.current) right.current.rotation.x = 0.32 + Math.sin(t * w * 1.17 + 1.3) * 0.1 * (0.3 + k)
    if (head.current) {
      head.current.rotation.x = 0.12 + Math.sin(t * 0.7) * 0.03
      head.current.rotation.z = Math.sin(t * 0.4) * 0.04
    }
    if (body.current) body.current.position.y = Math.sin(t * 1.3) * 0.012
  })
  const arm = (side: 1 | -1, ref: React.RefObject<THREE.Group | null>) => (
    <group ref={ref} position={[side * 0.5, 1.3, 0]} rotation={[0.32, 0, 0]}>
      <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.13, 0.1, 0.85, 6]} />
        {flat('#5b2d9a')}
      </mesh>
      <mesh position={[0, 0, 0.88]}>
        <icosahedronGeometry args={[0.11, 0]} />
        {flat('#f1c9a5')}
      </mesh>
    </group>
  )
  return (
    <group ref={body} position={[0, 0, -1.6]}>
      {/* robe */}
      <mesh position={[0, 0.7, 0]}>
        <coneGeometry args={[0.78, 1.5, 7]} />
        {flat('#6a35b5')}
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.36, 0.52, 0.45, 7]} />
        {flat('#5b2d9a')}
      </mesh>
      {/* a sash with a little gold buckle */}
      <mesh position={[0, 0.95, 0.4]}>
        <boxGeometry args={[0.16, 0.16, 0.06]} />
        {flat('#e8b93c', { metalness: 0.4 })}
      </mesh>
      {arm(1, right)}
      {arm(-1, left)}
      <group ref={head} position={[0, 1.78, 0.02]}>
        <mesh>
          <icosahedronGeometry args={[0.3, 1]} />
          {flat('#f1c9a5')}
        </mesh>
        {/* nose */}
        <mesh position={[0, -0.02, 0.3]} rotation={[0.5, 0, 0]}>
          <coneGeometry args={[0.07, 0.2, 5]} />
          {flat('#e8887a')}
        </mesh>
        {/* glasses that catch the screen */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.13, 0.07, 0.27]}>
            <circleGeometry args={[0.09, 8]} />
            <meshStandardMaterial color="#a8ffd0" emissive="#5dffa8" emissiveIntensity={0.9} />
          </mesh>
        ))}
        {/* beard */}
        <mesh position={[0, -0.42, 0.14]} rotation={[0.12, 0, Math.PI]}>
          <coneGeometry args={[0.3, 0.85, 7]} />
          {flat('#f4f1ea')}
        </mesh>
        <mesh position={[0, -0.12, 0.22]}>
          <sphereGeometry args={[0.24, 6, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          {flat('#f4f1ea')}
        </mesh>
        {/* hat: brim, a tall cone, and a dented tip that flops over */}
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[0.62, 0.62, 0.04, 9]} />
          {flat('#4a2480')}
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <coneGeometry args={[0.36, 0.7, 8]} />
          {flat('#5b2d9a')}
        </mesh>
        <group position={[0, 0.92, 0]} rotation={[0.5, 0, -0.35]}>
          <mesh position={[0, 0.2, 0]}>
            <coneGeometry args={[0.17, 0.5, 6]} />
            {flat('#5b2d9a')}
          </mesh>
        </group>
        <mesh position={[0, 0.34, 0]}>
          <torusGeometry args={[0.35, 0.03, 4, 9]} />
          {flat('#e8b93c')}
        </mesh>
        {/* stars */}
        {[
          [0.17, 0.6, 0.27],
          [-0.2, 0.5, 0.23],
        ].map((p, i) => (
          <mesh key={i} position={p as [number, number, number]}>
            <octahedronGeometry args={[0.035, 0]} />
            <meshStandardMaterial color="#ffe27a" emissive="#ffd23c" emissiveIntensity={1} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Candle({ x, y, z, seed }: { x: number; y: number; z: number; seed: number }) {
  const flame = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    // a gentle, slow flicker, never a flash
    const f = 1 + Math.sin(clock.elapsedTime * 2.1 + seed) * 0.06 + Math.sin(clock.elapsedTime * 3.7 + seed * 2) * 0.04
    if (flame.current) flame.current.scale.set(1, f, 1)
    if (light.current) light.current.intensity = 1.1 * f
  })
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 0.24, 6]} />
        {flat('#efe3c4')}
      </mesh>
      <mesh ref={flame} position={[0, 0.3, 0]}>
        <coneGeometry args={[0.035, 0.12, 5]} />
        <meshBasicMaterial color="#ffb347" />
      </mesh>
      <pointLight ref={light} position={[0, 0.4, 0.1]} color="#ff9a3c" intensity={1.1} distance={4} decay={2} />
    </group>
  )
}

function Cauldron() {
  const glow = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (glow.current) glow.current.position.y = 0.52 + Math.sin(clock.elapsedTime * 1.4) * 0.015
  })
  return (
    <group position={[-3.2, 0, -2.4]}>
      <mesh position={[0, 0.4, 0]}>
        <sphereGeometry args={[0.55, 8, 6, 0, Math.PI * 2, Math.PI / 3, Math.PI * 0.67]} />
        {flat('#1c1c26', { side: THREE.DoubleSide })}
      </mesh>
      <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.46, 0.05, 5, 9]} />
        {flat('#2b2b38')}
      </mesh>
      <mesh ref={glow} position={[0, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.44, 9]} />
        <meshBasicMaterial color="#6dff9a" />
      </mesh>
      <pointLight position={[0, 0.9, 0.2]} color="#5dff9a" intensity={1.4} distance={4} decay={2} />
    </group>
  )
}

/** The tiny world inside each orb */
function Diorama({ id }: { id: OrbId }) {
  const spin = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * 0.4
  })
  return (
    <group ref={spin} scale={0.9}>
      {id === 'work' && (
        <>
          <mesh position={[0, -0.12, 0]}>
            <boxGeometry args={[0.46, 0.05, 0.26]} />
            {flat('#8a5a2b')}
          </mesh>
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, -0.22, 0]}>
              <boxGeometry args={[0.04, 0.16, 0.2]} />
              {flat('#6d451f')}
            </mesh>
          ))}
          {['#ff6b1a', '#3b82f6', '#22c55e'].map((c, i) => (
            <mesh key={c} position={[-0.15 + i * 0.15, 0.04, 0.05 - i * 0.04]}>
              <boxGeometry args={[0.11, 0.11, 0.02]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.5} />
            </mesh>
          ))}
        </>
      )}
      {id === 'projects' && (
        <>
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.2, 0.18, 0.16]} />
            {flat('#9aa6b2', { metalness: 0.4 })}
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <boxGeometry args={[0.15, 0.12, 0.13]} />
            {flat('#c9d4de', { metalness: 0.4 })}
          </mesh>
          <mesh position={[0, 0.29, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.1, 4]} />
            {flat('#9aa6b2')}
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.025, 5, 4]} />
            <meshStandardMaterial color="#ff4d4d" emissive="#ff4d4d" emissiveIntensity={1} />
          </mesh>
          {[-0.07, 0.07].map((x) => (
            <mesh key={x} position={[x, 0.18, 0.07]}>
              <sphereGeometry args={[0.025, 5, 4]} />
              <meshBasicMaterial color="#5ad1ff" />
            </mesh>
          ))}
          {[-0.13, 0.13].map((x) => (
            <mesh key={x} position={[x, -0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.06, 0.06, 0.05, 7]} />
              {flat('#333844')}
            </mesh>
          ))}
        </>
      )}
      {id === 'about' && (
        <>
          <mesh position={[-0.06, 0.04, 0]}>
            <boxGeometry args={[0.26, 0.32, 0.03]} />
            {flat('#b98a4a')}
          </mesh>
          <mesh position={[-0.06, 0.04, 0.02]}>
            <planeGeometry args={[0.2, 0.26]} />
            <meshStandardMaterial color="#3a2a4f" />
          </mesh>
          <mesh position={[-0.06, 0.09, 0.03]}>
            <circleGeometry args={[0.055, 8]} />
            <meshStandardMaterial color="#f1c9a5" />
          </mesh>
          <mesh position={[-0.06, -0.03, 0.03]}>
            <circleGeometry args={[0.09, 8, 0, Math.PI]} />
            <meshStandardMaterial color="#ff7ab6" />
          </mesh>
          <mesh position={[0.2, -0.1, 0.06]}>
            <cylinderGeometry args={[0.055, 0.05, 0.1, 8]} />
            {flat('#f4f1ea')}
          </mesh>
          <mesh position={[0.26, -0.1, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.032, 0.01, 4, 8]} />
            {flat('#f4f1ea')}
          </mesh>
        </>
      )}
      {id === 'contact' && (
        <>
          <mesh position={[0, -0.04, 0]}>
            <boxGeometry args={[0.4, 0.26, 0.04]} />
            {flat('#f4efe2')}
          </mesh>
          <mesh position={[0, 0.06, 0.03]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[0.2, 0.14, 3]} />
            {flat('#e3d9c3')}
          </mesh>
          <mesh position={[0, 0.0, 0.05]}>
            <octahedronGeometry args={[0.04, 0]} />
            <meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={0.8} />
          </mesh>
        </>
      )}
      {id === 'return' && (
        <>
          <mesh>
            <torusGeometry args={[0.2, 0.035, 6, 14]} />
            <meshStandardMaterial color="#c9a7ff" emissive="#9a6bff" emissiveIntensity={0.9} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.17, 14]} />
            <meshBasicMaterial color="#2a1650" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, 0.001]}>
            <ringGeometry args={[0.04, 0.11, 10]} />
            <meshBasicMaterial color="#e6d6ff" side={THREE.DoubleSide} />
          </mesh>
        </>
      )}
    </group>
  )
}

function Orb({
  id, color, x, hovered, onHover, onPick,
}: { id: OrbId; color: string; x: number; hovered: boolean; onHover: (id: OrbId | null) => void; onPick: (id: OrbId) => void }) {
  const g = useRef<THREE.Group>(null)
  const seed = useMemo(() => x * 3.1, [x])
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const s = hovered ? 1.14 : 1
    g.current.scale.x += (s - g.current.scale.x) * Math.min(1, dt * 10)
    g.current.scale.setScalar(g.current.scale.x)
    g.current.position.y = 4.2 + Math.sin(clock.elapsedTime * 1.1 + seed) * 0.025 + (hovered ? 0.05 : 0)
  })
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    onHover(id)
    document.body.style.cursor = 'pointer'
  }
  return (
    <group ref={g} position={[x, 4.2, -3.4]}>
      <mesh
        onPointerOver={over}
        onPointerOut={() => {
          onHover(null)
          document.body.style.cursor = ''
        }}
        onClick={(e) => {
          e.stopPropagation()
          onPick(id)
        }}
      >
        <sphereGeometry args={[0.4, 18, 14]} />
        <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.22} roughness={0.05} metalness={0} clearcoat={1} emissive={color} emissiveIntensity={hovered ? 0.45 : 0.12} depthWrite={false} />
      </mesh>
      <Diorama id={id} />
      <pointLight color={color} intensity={hovered ? 2.6 : 1.3} distance={3} decay={2} />
    </group>
  )
}

function Rig({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  // the head drifts a little with the pointer, as if you were leaning in the monitor
  useFrame(({ pointer, camera }, dt) => {
    camera.position.x += (pointer.x * 0.35 - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y += (1.7 + pointer.y * 0.18 - camera.position.y) * Math.min(1, dt * 2)
    camera.lookAt(0, 2.4, -2)
  })
  return <group ref={g}>{children}</group>
}

export default function LairScene({
  typing, hovered, onHover, onPick,
}: { typing: React.RefObject<number>; hovered: OrbId | null; onHover: (id: OrbId | null) => void; onPick: (id: OrbId) => void }) {
  const [ready, setReady] = useState(false)
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 1.7, 3.6], fov: 60, near: 0.1, far: 40 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={() => setReady(true)}
      style={{ opacity: ready ? 1 : 0 }}
    >
      <color attach="background" args={['#0a0612']} />
      <fog attach="fog" args={['0a0612'.replace(/^/,'#'), 9, 20]} />
      <ambientLight intensity={0.9} color="#8b73c9" />
      <directionalLight position={[2, 5, 3]} intensity={0.8} color="#cdb8ff" />
      <pointLight position={[0, 3, -3]} color="#a070ff" intensity={2.2} distance={9} decay={2} />
      {/* the monitor's glow, from where the camera sits */}
      <pointLight position={[0, 1.9, 1.4]} color="#6dffb0" intensity={1.6} distance={6} decay={2} />
      <Rig>
        {/* walls and floor */}
        <mesh position={[0, 3.2, -4]}>
          <boxGeometry args={[14, 9, 0.3]} />
          {flat('#1c1230')}
        </mesh>
        <mesh position={[-4.6, 2.5, -1]} rotation={[0, Math.PI / 2.4, 0]}>
          <boxGeometry args={[8, 6, 0.3]} />
          {flat('#170e28')}
        </mesh>
        <mesh position={[4.6, 2.5, -1]} rotation={[0, -Math.PI / 2.4, 0]}>
          <boxGeometry args={[8, 6, 0.3]} />
          {flat('#170e28')}
        </mesh>
        <mesh position={[0, -0.1, -1]}>
          <boxGeometry args={[12, 0.2, 9]} />
          {flat('#241638')}
        </mesh>
        {/* desk and keyboard */}
        <mesh position={[0, 0.88, -0.4]}>
          <boxGeometry args={[3.2, 0.1, 1.5]} />
          {flat('#6d451f')}
        </mesh>
        <mesh position={[0, 0.97, -0.62]} rotation={[0.05, 0, 0]}>
          <boxGeometry args={[1.1, 0.05, 0.38]} />
          {flat('#262633')}
        </mesh>
        <mesh position={[0, 0.43, 0.3]}>
          <boxGeometry args={[3.2, 0.9, 0.08]} />
          {flat('#5a3a1e')}
        </mesh>
        {/* shelf */}
        <mesh position={[0, 3.75, -3.4]}>
          <boxGeometry args={[6, 0.1, 0.9]} />
          {flat('#5a3a1e')}
        </mesh>
        {[-3.3, 3.3].map((x) => (
          <mesh key={x} position={[x, 1.85, -3.4]}>
            <boxGeometry args={[0.12, 3.8, 0.7]} />
            {flat('#4a2f18')}
          </mesh>
        ))}
        {ORBS.map((o, i) => (
          <Orb key={o.id} id={o.id} color={o.color} x={(i - 2) * 1.3} hovered={hovered === o.id} onHover={onHover} onPick={onPick} />
        ))}
        <Candle x={-3.0} y={3.8} z={-3.3} seed={0} />
        <Candle x={3.0} y={3.8} z={-3.3} seed={2} />
        <Candle x={-1.3} y={0.93} z={-0.4} seed={4} />
        <Candle x={1.5} y={0.93} z={-0.3} seed={6} />
        <Cauldron />
        <Wizard typing={typing} />
      </Rig>
    </Canvas>
  )
}
