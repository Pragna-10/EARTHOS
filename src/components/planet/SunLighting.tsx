import * as THREE from 'three';

export function SunLighting({
  sunDirection,
  dayNightEnabled,
}: {
  sunDirection: THREE.Vector3;
  dayNightEnabled: boolean;
}) {
  const sunPos: [number, number, number] = [
    sunDirection.x * 16,
    sunDirection.y * 16,
    sunDirection.z * 16,
  ];

  if (!dayNightEnabled) {
    return (
      <>
        <ambientLight intensity={1.15} color="#e2e8f0" />
        <directionalLight position={[8, 6, 8]} intensity={0.9} color="#ffffff" />
      </>
    );
  }

  return (
    <>
      <ambientLight intensity={0.22} color="#7dd3fc" />
      <directionalLight position={sunPos} intensity={2.1} color="#fff7ed" />
      <directionalLight
        position={[-sunPos[0], -2, -sunPos[2]]}
        intensity={0.16}
        color="#1e3a8a"
      />
    </>
  );
}
