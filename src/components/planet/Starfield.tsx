import { Stars } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { QualityPreset } from '../../types/earthos';

export function Starfield({ quality }: { quality: QualityPreset }) {
  const starCount = quality === 'high' ? 3600 : quality === 'balanced' ? 2400 : 1200;

  // Subtle distant deep-space nebula backdrop sprite
  const nebulaTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
    grad.addColorStop(0.45, 'rgba(30, 58, 138, 0.08)');
    grad.addColorStop(1, 'rgba(3, 6, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, []);

  return (
    <group>
      <Stars
        radius={95}
        depth={55}
        count={starCount}
        factor={3.4}
        saturation={0.15}
        fade
        speed={0.35}
      />
      <sprite position={[-38, 18, -65]} scale={[55, 55, 1]}>
        <spriteMaterial map={nebulaTexture} transparent depthWrite={false} opacity={0.55} />
      </sprite>
      <sprite position={[42, -22, -70]} scale={[48, 48, 1]}>
        <spriteMaterial map={nebulaTexture} transparent depthWrite={false} opacity={0.4} />
      </sprite>
    </group>
  );
}
