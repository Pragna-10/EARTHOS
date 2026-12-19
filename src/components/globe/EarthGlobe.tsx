import { Canvas } from '@react-three/fiber';
import { Component, type ReactNode, useState } from 'react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { Earth } from '../planet/Earth';

class WebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('webgl2'))
    );
  } catch {
    return false;
  }
}

function GlobeFallback() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#03060c] p-8 text-center">
      <div className="max-w-md rounded border border-cyan-500/25 bg-[#0a1120]/90 p-6">
        <div className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          WebGL Context Unavailable
        </div>
        <h3 className="mt-2 text-lg font-semibold text-slate-100">
          3D Planetary Renderer Fallback
        </h3>
        <p className="mt-2 text-sm text-slate-400">
          Hardware-accelerated WebGL is unavailable in this browser environment. All EARTHOS
          navigation, search, telemetry panels, and data modules remain operational.
        </p>
      </div>
    </div>
  );
}

export function EarthGlobe() {
  const [webglSupported] = useState(() => isWebGLAvailable());
  const qualityPreset = useEarthOSStore((s) => s.settings.qualityPreset);

  if (!webglSupported) {
    return <GlobeFallback />;
  }

  const dpr: [number, number] =
    qualityPreset === 'high' ? [1, 2] : qualityPreset === 'balanced' ? [1, 1.5] : [1, 1];

  return (
    <WebGLErrorBoundary fallback={<GlobeFallback />}>
      <div className="relative h-full w-full">
        <Canvas
          camera={{ position: [0.4, 1.4, 4.9], fov: 42, near: 0.1, far: 200 }}
          dpr={dpr}
          gl={{ antialias: qualityPreset !== 'performance', powerPreference: 'high-performance' }}
        >
          <Earth />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
