import { useRef, useState, useCallback, useMemo, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

const GRID_SIZE = 0.6;
const PASTEL_COLORS = [
  "#FFD6E8",
  "#D6F5E3",
  "#D6E8FF",
  "#FFF3D6",
  "#E8D6FF",
  "#FFE0D6",
];

function snapToGrid(value, size) {
  return Math.round(value / size) * size;
}

function Voxel({ position, color }) {
  const groupRef = useRef();
  const scaleRef = useRef(0);

  const geometry = useMemo(
    () => new THREE.BoxGeometry(GRID_SIZE * 0.95, GRID_SIZE * 0.95, GRID_SIZE * 0.95),
    []
  );
  const edgesGeometry = useMemo(() => new THREE.EdgesGeometry(geometry), [geometry]);

  // animasi spawn: scale dari 0 -> 1 dengan sedikit overshoot
  useFrame((_, delta) => {
    if (scaleRef.current < 1) {
      scaleRef.current = Math.min(1, scaleRef.current + delta * 6);
      const s = scaleRef.current;
      // easeOutBack sederhana
      const eased = 1 + 1.7 * Math.pow(s - 1, 3) + 1.7 * Math.pow(s - 1, 2);
      if (groupRef.current) groupRef.current.scale.setScalar(Math.max(0, eased));
    }
  });

  return (
    <group position={position} ref={groupRef} scale={0}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={color} flatShading roughness={0.85} metalness={0} />
      </mesh>
      <lineSegments geometry={edgesGeometry}>
        <lineBasicMaterial color="#3a3a3a" transparent opacity={0.25} />
      </lineSegments>
    </group>
  );
}

function GhostTarget({ position }) {
  return (
    <mesh position={position}>
      <boxGeometry args={[GRID_SIZE * 0.95, GRID_SIZE * 0.95, GRID_SIZE * 0.95]} />
      <meshBasicMaterial color="#B8C4FF" transparent opacity={0.18} wireframe={false} />
    </mesh>
  );
}

function PinchCursor({ position, active }) {
  if (!position) return null;
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.08, 12, 12]} />
      <meshBasicMaterial color={active ? "#FF8FA8" : "#B8C4FF"} transparent opacity={0.7} />
    </mesh>
  );
}

export default function VoxelWorld({
  pinchEvent,
  pinchPoint,
  isPinching,
  fistEvent,
  clearEvent,
  challenge, // null = free build, object = mode challenge aktif
  onProgressChange,
}) {
  const [voxels, setVoxels] = useState([]);
  const lastPinchTRef = useRef(0);
  const lastFistTRef = useRef(0);
  const lastClearTRef = useRef(0);

  const mapToScene = useCallback((p) => {
    const sceneX = (p.x - 0.5) * 8;
    const sceneY = (0.5 - p.y) * 6;
    const sceneZ = p.z * 6;
    return [
      snapToGrid(sceneX, GRID_SIZE),
      snapToGrid(sceneY, GRID_SIZE),
      snapToGrid(sceneZ, GRID_SIZE),
    ];
  }, []);

  // spawn voxel saat pinch baru
  if (pinchEvent && pinchEvent.t !== lastPinchTRef.current) {
    lastPinchTRef.current = pinchEvent.t;
    const pos = mapToScene(pinchEvent);
    const color = PASTEL_COLORS[Math.floor(Math.random() * PASTEL_COLORS.length)];
    setVoxels((prev) => {
      const key = pos.join(",");
      if (prev.some((v) => v.key === key)) return prev;
      return [...prev, { key, position: pos, color }];
    });
  }

  // hapus voxel terdekat saat fist baru
  if (fistEvent && fistEvent.t !== lastFistTRef.current) {
    lastFistTRef.current = fistEvent.t;
    const fistPos = mapToScene(fistEvent);
    setVoxels((prev) => {
      if (prev.length === 0) return prev;
      let closestIdx = 0;
      let closestDist = Infinity;
      prev.forEach((v, i) => {
        const d = Math.hypot(
          v.position[0] - fistPos[0],
          v.position[1] - fistPos[1],
          v.position[2] - fistPos[2]
        );
        if (d < closestDist) {
          closestDist = d;
          closestIdx = i;
        }
      });
      // hanya hapus kalau cukup dekat (radius toleransi)
      if (closestDist < GRID_SIZE * 2) {
        return prev.filter((_, i) => i !== closestIdx);
      }
      return prev;
    });
  }

  // clear semua saat open palm baru
  if (clearEvent && clearEvent.t !== lastClearTRef.current) {
    lastClearTRef.current = clearEvent.t;
    setVoxels([]);
  }

  // hitung progress challenge: berapa target yang sudah terisi voxel
  useEffect(() => {
    if (!challenge || !onProgressChange) return;
    const filledCount = challenge.targets.filter((t) =>
      voxels.some(
        (v) =>
          Math.abs(v.position[0] - t[0]) < 0.05 &&
          Math.abs(v.position[1] - t[1]) < 0.05 &&
          Math.abs(v.position[2] - t[2]) < 0.05
      )
    ).length;
    onProgressChange(filledCount, challenge.targets.length);
  }, [voxels, challenge, onProgressChange]);

  const cursorPos = pinchPoint ? mapToScene(pinchPoint) : null;

  return (
    <Canvas shadows camera={{ position: [4, 4, 8], fov: 50 }} style={{ background: "#FAF7F2" }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 8, 5]} intensity={0.8} castShadow />
      <gridHelper args={[10, 16, "#E0D9CC", "#EDE8DE"]} />

      {challenge &&
        challenge.targets.map((pos, i) => <GhostTarget key={`ghost-${i}`} position={pos} />)}

      {voxels.map((v) => (
        <Voxel key={v.key} position={v.position} color={v.color} />
      ))}

      <PinchCursor position={cursorPos} active={isPinching} />

      <OrbitControls enablePan={false} />
    </Canvas>
  );
}