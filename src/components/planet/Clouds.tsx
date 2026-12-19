import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { EARTH_RADIUS } from './CoordinateSystem';

export function Clouds({
  cloudsMap,
  segments = 48,
}: {
  cloudsMap: THREE.Texture;
  segments?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.014;
    }
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[EARTH_RADIUS + 0.02, segments, segments]} />
      <meshStandardMaterial
        map={cloudsMap}
        transparent
        opacity={0.72}
        depthWrite={false}
        roughness={0.95}
        metalness={0.0}
      />
    </mesh>
  );
}
