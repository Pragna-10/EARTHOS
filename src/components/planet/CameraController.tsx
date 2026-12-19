import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { altitudeKmFromDistance, zoomPercentFromDistance } from '../../utils/geo';
import { flyToLocation } from './CoordinateSystem';

export function CameraController() {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const targetCameraPos = useRef<THREE.Vector3 | null>(null);
  const lastTelemetryRef = useRef<number>(0);

  const cameraCommand = useEarthOSStore((s) => s.cameraCommand);
  const zoomDeltaRequest = useEarthOSStore((s) => s.zoomDeltaRequest);
  const autoRotate = useEarthOSStore((s) => s.layers.autoRotate);
  const autoRotateSpeed = useEarthOSStore((s) => s.settings.autoRotateSpeed);
  const setCameraTelemetry = useEarthOSStore((s) => s.setCameraTelemetry);

  useEffect(() => {
    if (!cameraCommand) return;
    const dist = cameraCommand.distance ?? 4.0;
    targetCameraPos.current = flyToLocation(cameraCommand.lat, cameraCommand.lon, dist);
  }, [cameraCommand]);

  useEffect(() => {
    if (!zoomDeltaRequest) return;
    const currentDist = camera.position.length();
    const nextDist = THREE.MathUtils.clamp(currentDist + zoomDeltaRequest.delta, 2.55, 8.5);
    const dir = camera.position.clone().normalize();
    targetCameraPos.current = dir.multiplyScalar(nextDist);
  }, [zoomDeltaRequest, camera]);

  useFrame((_, delta) => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate && !targetCameraPos.current;
    }

    if (targetCameraPos.current) {
      camera.position.lerp(targetCameraPos.current, Math.min(1, delta * 4.5));
      if (camera.position.distanceTo(targetCameraPos.current) < 0.025) {
        targetCameraPos.current = null;
      }
      controlsRef.current?.update();
    }

    const now = performance.now();
    if (now - lastTelemetryRef.current > 160) {
      lastTelemetryRef.current = now;
      const dist = camera.position.length();
      setCameraTelemetry(altitudeKmFromDistance(dist), zoomPercentFromDistance(dist, 2.55, 8.5));
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping
      dampingFactor={0.055}
      minDistance={2.55}
      maxDistance={8.5}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI - 0.12}
      rotateSpeed={0.55}
      zoomSpeed={0.75}
      autoRotate={autoRotate}
      autoRotateSpeed={autoRotateSpeed}
      onStart={() => {
        targetCameraPos.current = null;
      }}
    />
  );
}
