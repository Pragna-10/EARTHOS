import * as THREE from 'three';
import type { GeoCoordinates } from '../../types/earthos';

export const EARTH_RADIUS = 2.0;
export const EARTH_REAL_RADIUS_KM = 6371;

/**
 * Converts latitude and longitude (in degrees) to a 3D Cartesian vector
 * on a sphere of the given radius, matching standard equirectangular UV mapping.
 */
export function latLngToVector3(
  lat: number,
  lon: number,
  radius: number = EARTH_RADIUS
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
export function vector3ToLatLng(point: THREE.Vector3): GeoCoordinates {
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

/**
 * Raycasts normalized screen coordinates (NDC -1..1) against the Earth sphere
 * and returns the exact geographic latitude/longitude, or null if missed.
 */
export function screenToLatLng(
  ndcX: number,
  ndcY: number,
  camera: THREE.Camera,
  radius: number = EARTH_RADIUS
): GeoCoordinates | null {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), radius);
  const hit = new THREE.Vector3();
  const intersected = raycaster.ray.intersectSphere(sphere, hit);
  if (!intersected) return null;
  return vector3ToLatLng(hit);
}

/**
 * Computes a target camera position vector for flying to a geographic location.
 */
export function flyToLocation(lat: number, lon: number, distance: number = 4.0): THREE.Vector3 {
  return latLngToVector3(lat, lon, distance);
}

/**
 * Returns the sub-satellite geographic coordinates directly beneath the camera.
 */
export function getCurrentCoordinates(camera: THREE.Camera): GeoCoordinates {
  return vector3ToLatLng(camera.position);
}

/**
 * Lightweight regional classifier for clicked globe coordinates.
 */
export function identifyRegion(lat: number, lon: number): string {
  if (lat > 66.5) return 'Arctic Circle';
  if (lat < -60) return 'Antarctica / Southern Ocean';
  if (lat >= 6 && lat <= 36 && lon >= 68 && lon <= 98) return 'India / South Asia';
  if (lat >= 12 && lat <= 32 && lon >= 34 && lon <= 60) return 'Middle East / Arabian Peninsula';
  if (lat >= 30 && lat <= 46 && lon >= -6 && lon <= 36) return 'Mediterranean Basin';
  if (lat >= 10 && lat <= 26 && lon >= 78 && lon <= 96) return 'Bay of Bengal';
  if (lat >= 5 && lat <= 25 && lon >= 52 && lon <= 77) return 'Arabian Sea';
  if (lat >= -10 && lat <= 25 && lon >= 95 && lon <= 141) return 'Southeast Asia';
  if (lat >= 20 && lat <= 54 && lon >= 98 && lon <= 146) return 'East Asia';
  if (lat >= 35 && lat <= 71 && lon >= -11 && lon <= 45) return 'Europe';
  if (lat >= -35 && lat < 35 && lon >= -18 && lon <= 52) return 'Africa';
  if (lat >= 24 && lat <= 72 && lon >= -168 && lon <= -52) return 'North America';
  if (lat >= 7 && lat < 24 && lon >= -118 && lon <= -59) return 'Central America & Caribbean';
  if (lat >= -56 && lat < 15 && lon >= -82 && lon <= -34) return 'South America';
  if (lat >= 5 && lat <= 77 && lon > 45 && lon <= 180) return 'Asia';
  if (lat >= -47 && lat <= -10 && lon >= 112 && lon <= 179) return 'Australia & Oceania';
  if (lon > -75 && lon < 20 && lat > 0) return 'North Atlantic Ocean';
  if (lon > -75 && lon < 20 && lat <= 0) return 'South Atlantic Ocean';
  if (lon >= 20 && lon <= 120 && lat < 25) return 'Indian Ocean';
  return lat >= 0 ? 'North Pacific Ocean' : 'South Pacific Ocean';
}
