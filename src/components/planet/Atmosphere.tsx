import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EARTH_RADIUS } from './CoordinateSystem';

const VERTEX_SHADER = `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vNormal;
  uniform vec3 uGlowColor;
  uniform float uIntensity;

  void main() {
    float rim = max(0.0, 0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)));
    float intensity = pow(rim, 3.6) * uIntensity;
    gl_FragColor = vec4(uGlowColor, 1.0) * intensity;
  }
`;

export function Atmosphere({
  intensity = 0.95,
  segments = 64,
}: {
  intensity?: number;
  segments?: number;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uGlowColor: { value: new THREE.Color('#38bdf8') },
      uIntensity: { value: 0.95 },
    }),
    []
  );

  useFrame(() => {
    if (matRef.current) {
      matRef.current.uniforms.uIntensity.value = intensity;
    }
  });

  return (
    <mesh scale={[1.075, 1.075, 1.075]}>
      <sphereGeometry args={[EARTH_RADIUS, segments, segments]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        blending={THREE.AdditiveBlending}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
