import * as THREE from 'three';
import type { GeoCoordinates } from '../types/earthos';

export const EARTH_RADIUS_UNITS = 2.0;
export const EARTH_REAL_RADIUS_KM = 6371;

/**
 * Converts geographic latitude/longitude (degrees) to a 3D Cartesian point
 * on a sphere of the given radius, aligned with standard equirectangular UV mapping.
 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius: number = EARTH_RADIUS_UNITS
): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return new THREE.Vector3(x, y, z);
}

/**
 * Converts a 3D point on or near the Earth sphere back to latitude and longitude (degrees).
 */
export function vector3ToLatLon(point: THREE.Vector3): GeoCoordinates {
  const normalized = point.clone().normalize();
  const lat = 90 - Math.acos(THREE.MathUtils.clamp(normalized.y, -1, 1)) * (180 / Math.PI);
  const theta = Math.atan2(normalized.z, -normalized.x);
  let lon = theta * (180 / Math.PI) - 180;

  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;

  return {
    lat: Number(lat.toFixed(4)),
    lon: Number(lon.toFixed(4)),
  };
}

export function formatCoordinate(value: number, posLabel: string, negLabel: string): string {
  const abs = Math.abs(value).toFixed(2);
  const hemi = value >= 0 ? posLabel : negLabel;
  return `${abs}° ${hemi}`;
}

export function formatLatLon(coords: GeoCoordinates): string {
  return `${formatCoordinate(coords.lat, 'N', 'S')}  ${formatCoordinate(coords.lon, 'E', 'W')}`;
}

export function altitudeKmFromDistance(cameraDistance: number): number {
  const ratio = Math.max(0.05, (cameraDistance - EARTH_RADIUS_UNITS) / EARTH_RADIUS_UNITS);
  return Math.round(ratio * EARTH_REAL_RADIUS_KM);
}

export function zoomPercentFromDistance(cameraDistance: number, minDist = 2.65, maxDist = 8.5): number {
  const clamped = THREE.MathUtils.clamp(cameraDistance, minDist, maxDist);
  const pct = (1 - (clamped - minDist) / (maxDist - minDist)) * 100;
  return Math.round(pct);
}
