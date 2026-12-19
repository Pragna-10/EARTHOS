import { useMemo } from 'react';
import * as THREE from 'three';
import { EARTH_RADIUS, latLngToVector3 } from './CoordinateSystem';

interface GeographicGridProps {
  showGraticule: boolean;
  showEquator: boolean;
  showPrimeMeridian: boolean;
  opacity: number;
}

export function GeographicGrid({
  showGraticule,
  showEquator,
  showPrimeMeridian,
  opacity,
}: GeographicGridProps) {
  const radius = EARTH_RADIUS + 0.009;

  const graticuleGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let lat = -60; lat <= 60; lat += 30) {
      if (lat === 0) continue;
      for (let lon = -180; lon < 180; lon += 5) {
        points.push(latLngToVector3(lat, lon, radius));
        points.push(latLngToVector3(lat, lon + 5, radius));
      }
    }
    for (let lon = -180; lon < 180; lon += 30) {
      if (lon === 0) continue;
      for (let lat = -85; lat < 85; lat += 5) {
        points.push(latLngToVector3(lat, lon, radius));
        points.push(latLngToVector3(lat + 5, lon, radius));
      }
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [radius]);

  const equatorGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let lon = -180; lon < 180; lon += 4) {
      points.push(latLngToVector3(0, lon, radius + 0.002));
      points.push(latLngToVector3(0, lon + 4, radius + 0.002));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [radius]);

  const primeMeridianGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let lat = -88; lat < 88; lat += 4) {
      points.push(latLngToVector3(lat, 0, radius + 0.002));
      points.push(latLngToVector3(lat + 4, 0, radius + 0.002));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [radius]);

  return (
    <group>
      {showGraticule && (
        <lineSegments geometry={graticuleGeometry}>
          <lineBasicMaterial color="#38bdf8" transparent opacity={opacity} />
        </lineSegments>
      )}
      {showEquator && (
        <lineSegments geometry={equatorGeometry}>
          <lineBasicMaterial color="#22d3ee" transparent opacity={Math.min(1, opacity * 2.4)} />
        </lineSegments>
      )}
      {showPrimeMeridian && (
        <lineSegments geometry={primeMeridianGeometry}>
          <lineBasicMaterial color="#f59e0b" transparent opacity={Math.min(1, opacity * 2.2)} />
        </lineSegments>
      )}
    </group>
  );
}
