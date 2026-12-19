import * as THREE from 'three';
import { HOOGHLY_RIVER_LATLON, KOLKATA_CENTER, latLonToKolkataKm } from '../../data/kolkataFallback';

export const MAP_CENTER_X_KM = 2.0;
export const MAP_CENTER_Z_KM = 0.5;
export const MAP_WIDTH_KM = 28;
export const MAP_HEIGHT_KM = 26;

const CANVAS_W = 2048;
const CANVAS_H = Math.round((CANVAS_W * MAP_HEIGHT_KM) / MAP_WIDTH_KM);

function kmToCanvas(x_km: number, z_km: number): [number, number] {
  const minX = MAP_CENTER_X_KM - MAP_WIDTH_KM / 2;
  const minZ = MAP_CENTER_Z_KM - MAP_HEIGHT_KM / 2;
  const px = ((x_km - minX) / MAP_WIDTH_KM) * CANVAS_W;
  const py = ((z_km - minZ) / MAP_HEIGHT_KM) * CANVAS_H;
  return [px, py];
}

function kolkataKmToLatLon(x_km: number, z_km: number): { lat: number; lon: number } {
  const dLat = -z_km / 110.574;
  const dLon = x_km / (111.32 * Math.cos((KOLKATA_CENTER.lat * Math.PI) / 180));
  return {
    lat: KOLKATA_CENTER.lat + dLat,
    lon: KOLKATA_CENTER.lon + dLon,
  };
}

function lon2tileX(lon: number, zoom: number): number {
  return Math.floor(((lon + 180) / 360) * Math.pow(2, zoom));
}

function lat2tileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, zoom)
  );
}

function tile2lon(tx: number, zoom: number): number {
  return (tx / Math.pow(2, zoom)) * 360 - 180;
}

function tile2lat(ty: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * ty) / Math.pow(2, zoom);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

let cachedMapTexture: THREE.CanvasTexture | null = null;

/**
 * Creates a georeferenced 3D ground texture for Kolkata's 28 km x 26 km domain.
 * Renders an immediate scientific base map and upgrades it asynchronously with
 * real OpenStreetMap CartoDB Dark Matter tiles when online.
 */
export function getKolkataMapTexture(): THREE.CanvasTexture {
  if (cachedMapTexture) return cachedMapTexture;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  // Immediate dark scientific fallback base
  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle 1 km coordinate grid
  ctx.strokeStyle = 'rgba(14, 116, 144, 0.22)';
  ctx.lineWidth = 1;
  for (let x = MAP_CENTER_X_KM - MAP_WIDTH_KM / 2; x <= MAP_CENTER_X_KM + MAP_WIDTH_KM / 2; x += 1) {
    const [px] = kmToCanvas(x, 0);
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, CANVAS_H);
    ctx.stroke();
  }
  for (let z = MAP_CENTER_Z_KM - MAP_HEIGHT_KM / 2; z <= MAP_CENTER_Z_KM + MAP_HEIGHT_KM / 2; z += 1) {
    const [, py] = kmToCanvas(0, z);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(CANVAS_W, py);
    ctx.stroke();
  }

  // Maidan green belt fallback
  const [mx1, mz1] = kmToCanvas(-2.1, 0.3);
  const [mx2, mz2] = kmToCanvas(-0.7, 2.2);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fillRect(mx1, mz1, mx2 - mx1, mz2 - mz1);

  // Hooghly River fallback channel
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
  ctx.lineWidth = 36;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  HOOGHLY_RIVER_LATLON.forEach(([lat, lon], idx) => {
    const { x_km, z_km } = latLonToKolkataKm(lat, lon);
    const [px, py] = kmToCanvas(x_km, z_km);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  cachedMapTexture = texture;

  // Fetch real OSM CartoDB Dark Matter tiles at zoom 13 for exact Kolkata bounding box
  const zoom = 13;
  const nw = kolkataKmToLatLon(MAP_CENTER_X_KM - MAP_WIDTH_KM / 2, MAP_CENTER_Z_KM - MAP_HEIGHT_KM / 2);
  const se = kolkataKmToLatLon(MAP_CENTER_X_KM + MAP_WIDTH_KM / 2, MAP_CENTER_Z_KM + MAP_HEIGHT_KM / 2);

  const minTx = lon2tileX(nw.lon, zoom);
  const maxTx = lon2tileX(se.lon, zoom);
  const minTy = lat2tileY(nw.lat, zoom);
  const maxTy = lat2tileY(se.lat, zoom);

  const subdomains = ['a', 'b', 'c', 'd'];

  for (let tx = minTx; tx <= maxTx; tx++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      const sub = subdomains[(tx + ty) % subdomains.length];
      const url = `https://${sub}.basemaps.cartocdn.com/dark_all/${zoom}/${tx}/${ty}.png`;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const wLon = tile2lon(tx, zoom);
        const eLon = tile2lon(tx + 1, zoom);
        const nLat = tile2lat(ty, zoom);
        const sLat = tile2lat(ty + 1, zoom);

        const nwKm = latLonToKolkataKm(nLat, wLon);
        const seKm = latLonToKolkataKm(sLat, eLon);
        const [px1, py1] = kmToCanvas(nwKm.x_km, nwKm.z_km);
        const [px2, py2] = kmToCanvas(seKm.x_km, seKm.z_km);

        ctx.drawImage(img, px1, py1, px2 - px1 + 0.8, py2 - py1 + 0.8);
        texture.needsUpdate = true;
      };
      img.src = url;
    }
  }

  return texture;
}
