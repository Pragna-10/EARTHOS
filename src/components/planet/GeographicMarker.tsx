import { Html, Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  ClickedLocationInfo,
  EarthMarker,
  MarkerCategory,
  SeverityLevel,
} from '../../types/earthos';
import { EARTH_RADIUS, latLngToVector3 } from './CoordinateSystem';

const CATEGORY_COLORS: Record<MarkerCategory, string> = {
  station: '#22d3ee',
  weather: '#38bdf8',
  ocean: '#2dd4bf',
  city: '#10b981',
  wildfire: '#f59e0b',
  earthquake: '#fb7185',
};

const SEVERITY_BADGE: Record<SeverityLevel, string> = {
  nominal: 'text-emerald-400 border-emerald-500/40',
  advisory: 'text-sky-400 border-sky-500/40',
  elevated: 'text-amber-400 border-amber-500/40',
  critical: 'text-rose-400 border-rose-500/40',
};

export function GeographicMarkerPoint({
  marker,
  isSelected,
  onSelect,
}: {
  marker: EarthMarker;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pulseRef = useRef<THREE.Mesh>(null);

  const position = useMemo(
    () => latLngToVector3(marker.coordinates.lat, marker.coordinates.lon, EARTH_RADIUS + 0.026),
    [marker.coordinates.lat, marker.coordinates.lon]
  );

  const quaternion = useMemo(
    () =>
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        position.clone().normalize()
      ),
    [position]
  );

  const color = CATEGORY_COLORS[marker.category] ?? '#22d3ee';
  const shouldPulse =
    isSelected || marker.severity === 'elevated' || marker.severity === 'critical';

  useFrame(({ clock }) => {
    if (!pulseRef.current || !shouldPulse) return;
    const t = (clock.getElapsedTime() * 1.4) % 1;
    const scale = 1 + t * 1.9;
    pulseRef.current.scale.set(scale, scale, 1);
    const mat = pulseRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - t) * 0.68;
  });

  return (
    <group position={position}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[isSelected ? 0.036 : 0.024, 16, 16]} />
        <meshBasicMaterial color={isSelected ? '#ffffff' : color} />
      </mesh>

      {shouldPulse && (
        <mesh ref={pulseRef} quaternion={quaternion}>
          <ringGeometry args={[0.032, 0.044, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      )}

      {(hovered || isSelected) && (
        <Html
          distanceFactor={8}
          position={[0, 0.065, 0]}
          style={{ pointerEvents: 'none' }}
          zIndexRange={[10, 0]}
        >
          <div className="min-w-[175px] rounded border border-cyan-500/35 bg-[#070d19]/92 px-2.5 py-1.5 text-left shadow-lg backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                {marker.category}
              </span>
              <span
                className={`rounded border px-1 py-0.5 font-mono text-[9px] uppercase ${SEVERITY_BADGE[marker.severity]}`}
              >
                {marker.severity}
              </span>
            </div>
            <div className="mt-0.5 whitespace-nowrap text-xs font-medium text-slate-100">
              {marker.name}
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              {marker.coordinates.lat.toFixed(2)}°, {marker.coordinates.lon.toFixed(2)}°
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

export function ClickedLocationPin({ location }: { location: ClickedLocationInfo }) {
  const position = useMemo(
    () => latLngToVector3(location.coordinates.lat, location.coordinates.lon, EARTH_RADIUS + 0.028),
    [location.coordinates.lat, location.coordinates.lon]
  );

  const quaternion = useMemo(
    () =>
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        position.clone().normalize()
      ),
    [position]
  );

  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.026, 16, 16]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>
      <mesh quaternion={quaternion}>
        <ringGeometry args={[0.036, 0.05, 24]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      <Html distanceFactor={8} position={[0, 0.06, 0]} style={{ pointerEvents: 'none' }}>
        <div className="rounded border border-cyan-400/45 bg-[#070d19]/92 px-2 py-1 font-mono text-[10px] text-cyan-200 whitespace-nowrap shadow-lg">
          {location.region} ({location.coordinates.lat.toFixed(2)}°,{' '}
          {location.coordinates.lon.toFixed(2)}°)
        </div>
      </Html>
    </group>
  );
}

export function ArcConnections({ markers }: { markers: EarthMarker[] }) {
  const arcs = useMemo(() => {
    const stations = markers.filter((m) => m.category === 'station');
    const targets = markers.filter((m) => m.severity === 'elevated' || m.severity === 'critical');
    if (stations.length === 0 || targets.length === 0) return [];

    const primary = stations[0];
    return targets.map((target) => {
      const start = latLngToVector3(
        primary.coordinates.lat,
        primary.coordinates.lon,
        EARTH_RADIUS + 0.025
      );
      const end = latLngToVector3(
        target.coordinates.lat,
        target.coordinates.lon,
        EARTH_RADIUS + 0.025
      );
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const dist = start.distanceTo(end);
      mid.normalize().multiplyScalar(EARTH_RADIUS + 0.18 + dist * 0.22);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      return {
        id: `${primary.id}-${target.id}`,
        points: curve.getPoints(36),
      };
    });
  }, [markers]);

  return (
    <group>
      {arcs.map((arc) => (
        <Line
          key={arc.id}
          points={arc.points}
          color="#22d3ee"
          transparent
          opacity={0.35}
          lineWidth={1.1}
        />
      ))}
    </group>
  );
}
