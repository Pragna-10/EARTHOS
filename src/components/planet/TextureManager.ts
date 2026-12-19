import * as THREE from 'three';
import type { QualityPreset } from '../../types/earthos';

export interface EarthTextureBundle {
  dayMap: THREE.Texture;
  nightMap: THREE.Texture;
  cloudsMap: THREE.Texture;
  bumpMap: THREE.Texture;
  specularMap: THREE.Texture;
  resolution: { width: number; height: number };
  dispose: () => void;
}

const RESOLUTION_BY_QUALITY: Record<QualityPreset, { width: number; height: number }> = {
  high: { width: 2048, height: 1024 },
  balanced: { width: 1024, height: 512 },
  performance: { width: 512, height: 256 },
};

const LANDMASS_POLYGONS: Array<Array<[number, number]>> = [
  // North America
  [
    [-168, 65], [-160, 71], [-136, 69], [-125, 72], [-95, 70], [-82, 62],
    [-64, 60], [-55, 52], [-66, 44], [-75, 35], [-81, 25], [-83, 30],
    [-90, 29], [-97, 26], [-96, 19], [-88, 21], [-83, 10], [-78, 8],
    [-85, 11], [-94, 15], [-105, 20], [-110, 24], [-117, 32], [-124, 41],
    [-125, 49], [-135, 57], [-152, 60], [-162, 55],
  ],
  // Greenland
  [[-52, 60], [-42, 60], [-22, 70], [-18, 81], [-45, 83], [-68, 77], [-56, 68]],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
    [-40, -22], [-48, -28], [-54, -34], [-62, -41], [-66, -50], [-68, -55],
    [-74, -52], [-73, -42], [-71, -30], [-70, -18], [-77, -12], [-81, -5], [-79, 2],
  ],
  // Europe
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [8, 58],
    [12, 56], [18, 55], [20, 60], [16, 68], [28, 71], [42, 67], [58, 69],
    [60, 55], [48, 45], [38, 45], [30, 46], [28, 41], [23, 38], [18, 40],
    [15, 38], [12, 42], [8, 44], [3, 43], [-4, 36],
  ],
  // UK & Ireland
  [[-6, 50], [1, 51], [-2, 58], [-6, 57]],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [11, 33], [24, 32], [32, 31],
    [35, 26], [43, 12], [51, 12], [49, 4], [41, -2], [40, -11], [35, -20],
    [31, -30], [20, -35], [17, -30], [14, -22], [12, -12], [9, 4], [2, 6],
    [-8, 5], [-15, 11],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -18]],
  // Asia
  [
    [28, 41], [36, 37], [35, 31], [40, 20], [45, 13], [58, 22], [56, 26],
    [66, 25], [72, 20], [77, 8], [82, 16], [90, 22], [97, 16], [103, 2],
    [105, 10], [109, 13], [108, 21], [120, 24], [122, 31], [120, 37],
    [126, 38], [129, 35], [135, 44], [142, 54], [156, 51], [163, 60],
    [178, 66], [170, 69], [140, 73], [105, 77], [85, 73], [68, 70],
    [58, 69], [60, 55], [48, 45], [38, 45],
  ],
  // Japan
  [[130, 32], [136, 34], [141, 38], [145, 44], [140, 42], [136, 37], [131, 34]],
  // Maritime Southeast Asia
  [[96, 5], [105, -6], [114, -8], [117, 4], [109, 1]],
  // Australia
  [
    [114, -22], [122, -17], [131, -12], [136, -12], [136, -15], [141, -16],
    [143, -11], [146, -18], [153, -26], [150, -37], [141, -38], [135, -34],
    [129, -32], [122, -34], [115, -34], [114, -27],
  ],
  // New Zealand
  [[167, -46], [172, -43], [178, -37], [174, -36], [171, -41]],
  // Antarctica
  [
    [-180, -72], [-120, -74], [-60, -65], [-30, -75], [0, -70], [45, -68],
    [90, -67], [140, -67], [170, -72], [180, -72], [180, -90], [-180, -90],
  ],
];

// Major global metropolitan corridors [lon, lat, radiusDeg, intensity] for realistic night lights
const CITY_CORRIDORS: Array<[number, number, number, number]> = [
  [-74.0, 40.7, 7, 1.0], // US Northeast
  [-87.6, 41.8, 6, 0.85], // Midwest
  [-118.2, 34.0, 5, 0.9], // California
  [-95.3, 29.7, 4.5, 0.75], // Texas
  [-99.1, 19.4, 4, 0.8], // Mexico City
  [-46.6, -23.5, 5, 0.85], // Sao Paulo / Rio
  [-58.4, -34.6, 3.5, 0.75], // Buenos Aires
  [-0.1, 51.5, 5.5, 0.95], // UK
  [2.3, 48.8, 6.5, 0.95], // Western Europe
  [12.5, 41.9, 5, 0.85], // Italy
  [37.6, 55.7, 5, 0.85], // Moscow
  [31.2, 30.0, 4, 0.9], // Nile Delta
  [3.4, 6.5, 4, 0.75], // West Africa coast
  [28.0, -26.2, 3.5, 0.75], // Johannesburg
  [55.3, 25.2, 4, 0.85], // Persian Gulf
  [77.2, 28.6, 7, 0.95], // Northern India
  [72.8, 19.0, 5, 0.85], // Western India
  [100.5, 13.7, 4.5, 0.8], // Southeast Asia
  [106.8, -6.2, 4, 0.8], // Java
  [116.4, 39.9, 7, 1.0], // Beijing / North China
  [121.4, 31.2, 6.5, 1.0], // Shanghai / Yangtze
  [114.1, 22.3, 5, 0.95], // Pearl River Delta
  [127.0, 37.5, 3.5, 0.95], // Seoul
  [139.7, 35.6, 5, 1.0], // Tokyo / Honshu
  [151.2, -33.8, 3, 0.75], // Sydney
];

function lonToX(lon: number, width: number): number {
  return ((lon + 180) / 360) * width;
}

function latToY(lat: number, height: number): number {
  return ((90 - lat) / 180) * height;
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amplitude *= 0.5;
  }
  return value;
}

function drawLandMask(width: number, height: number): Uint8ClampedArray {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const ctx = maskCanvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#999999';
  ctx.lineWidth = Math.max(1.5, width / 512);

  for (const poly of LANDMASS_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const x = lonToX(lon, width);
      const y = latToY(lat, height);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return ctx.getImageData(0, 0, width, height).data;
}

const textureCache = new Map<QualityPreset, EarthTextureBundle>();

export function loadEarthTextures(
  quality: QualityPreset,
  onProgress?: (pct: number) => void
): EarthTextureBundle {
  const cached = textureCache.get(quality);
  if (cached) {
    onProgress?.(100);
    return cached;
  }

  onProgress?.(15);
  const { width, height } = RESOLUTION_BY_QUALITY[quality];
  const landMask = drawLandMask(width, height);
  onProgress?.(35);

  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = width;
  dayCanvas.height = height;
  const dayCtx = dayCanvas.getContext('2d')!;
  const dayImg = dayCtx.createImageData(width, height);

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = width;
  nightCanvas.height = height;
  const nightCtx = nightCanvas.getContext('2d')!;
  const nightImg = nightCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(width, height);

  const specCanvas = document.createElement('canvas');
  specCanvas.width = width;
  specCanvas.height = height;
  const specCtx = specCanvas.getContext('2d')!;
  const specImg = specCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const lat = 90 - (y / height) * 180;
    const absLat = Math.abs(lat);

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const lon = (x / width) * 360 - 180;
      const maskVal = landMask[idx] / 255;

      const nx = (x / width) * 16;
      const ny = (y / height) * 8;
      const detail = fbm(nx, ny, 4);
      const micro = fbm(nx * 2.8 + 11.3, ny * 2.8 + 4.7, 3);

      const isLand = maskVal + (detail - 0.5) * 0.22 > 0.52;

      if (isLand) {
        const polarFactor = THREE.MathUtils.smoothstep(absLat, 63, 81);
        const aridFactor = THREE.MathUtils.smoothstep(1 - Math.abs(absLat - 24) / 18, 0.2, 0.9);
        const elevation = THREE.MathUtils.clamp(detail * 0.68 + micro * 0.32, 0, 1);

        let r = 24 + elevation * 38;
        let g = 62 + elevation * 44;
        let b = 46 + elevation * 22;

        // Arid / desert belts
        r = THREE.MathUtils.lerp(r, 114 + elevation * 36, aridFactor * 0.68);
        g = THREE.MathUtils.lerp(g, 95 + elevation * 28, aridFactor * 0.68);
        b = THREE.MathUtils.lerp(b, 64 + elevation * 20, aridFactor * 0.68);

        // Polar ice caps
        r = THREE.MathUtils.lerp(r, 218, polarFactor);
        g = THREE.MathUtils.lerp(g, 232, polarFactor);
        b = THREE.MathUtils.lerp(b, 244, polarFactor);

        dayImg.data[idx] = r;
        dayImg.data[idx + 1] = g;
        dayImg.data[idx + 2] = b;
        dayImg.data[idx + 3] = 255;

        const bump = Math.round(135 + elevation * 118);
        bumpImg.data[idx] = bump;
        bumpImg.data[idx + 1] = bump;
        bumpImg.data[idx + 2] = bump;
        bumpImg.data[idx + 3] = 255;

        const spec = polarFactor > 0.65 ? 90 : 14;
        specImg.data[idx] = spec;
        specImg.data[idx + 1] = spec;
        specImg.data[idx + 2] = spec;
        specImg.data[idx + 3] = 255;

        // Nighttime city lights along urban corridors
        let light = 0;
        for (let c = 0; c < CITY_CORRIDORS.length; c++) {
          const [clon, clat, rad, inten] = CITY_CORRIDORS[c];
          const dLon = lon - clon;
          const dLat = lat - clat;
          const d2 = dLon * dLon + dLat * dLat;
          if (d2 < rad * rad) {
            const falloff = Math.exp(-d2 / (rad * rad * 0.28));
            const sparkle = hash2D(x * 0.73, y * 0.73) > 0.38 ? 1 : 0.25;
            light = Math.max(light, falloff * inten * sparkle * (0.45 + micro * 0.75));
          }
        }
        const clampedLight = THREE.MathUtils.clamp(light, 0, 1);
        nightImg.data[idx] = Math.round(255 * clampedLight);
        nightImg.data[idx + 1] = Math.round(196 * clampedLight);
        nightImg.data[idx + 2] = Math.round(92 * clampedLight);
        nightImg.data[idx + 3] = 255;
      } else {
        // Bathymetric ocean
        const shelf = maskVal * 0.8 + detail * 0.2;
        const depthNoise = micro * 0.35;

        dayImg.data[idx] = Math.round(6 + shelf * 15 + depthNoise * 5);
        dayImg.data[idx + 1] = Math.round(24 + shelf * 48 + depthNoise * 14);
        dayImg.data[idx + 2] = Math.round(54 + shelf * 76 + depthNoise * 20);
        dayImg.data[idx + 3] = 255;

        const bump = Math.round(70 + shelf * 42);
        bumpImg.data[idx] = bump;
        bumpImg.data[idx + 1] = bump;
        bumpImg.data[idx + 2] = bump;
        bumpImg.data[idx + 3] = 255;

        specImg.data[idx] = 190;
        specImg.data[idx + 1] = 205;
        specImg.data[idx + 2] = 220;
        specImg.data[idx + 3] = 255;

        nightImg.data[idx] = 0;
        nightImg.data[idx + 1] = 0;
        nightImg.data[idx + 2] = 0;
        nightImg.data[idx + 3] = 255;
      }
    }
  }

  dayCtx.putImageData(dayImg, 0, 0);
  nightCtx.putImageData(nightImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  specCtx.putImageData(specImg, 0, 0);
  onProgress?.(75);

  // Soft swirling cloud layer
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const cloudCtx = cloudCanvas.getContext('2d')!;
  const cloudImg = cloudCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const nx = (x / width) * 11 + 3.1;
      const ny = (y / height) * 6.5 + 1.7;
      const swirl = fbm(nx + Math.sin(ny * 1.5) * 0.65, ny, 4);
      const alpha = THREE.MathUtils.clamp((swirl - 0.51) * 2.9, 0, 1);

      cloudImg.data[idx] = 232;
      cloudImg.data[idx + 1] = 242;
      cloudImg.data[idx + 2] = 255;
      cloudImg.data[idx + 3] = Math.round(alpha * 165);
    }
  }
  cloudCtx.putImageData(cloudImg, 0, 0);

  const dayMap: THREE.Texture = new THREE.CanvasTexture(dayCanvas);
  dayMap.colorSpace = THREE.SRGBColorSpace;
  dayMap.anisotropy = quality === 'high' ? 8 : 4;

  const nightMap: THREE.Texture = new THREE.CanvasTexture(nightCanvas);
  nightMap.colorSpace = THREE.SRGBColorSpace;

  const cloudsMap: THREE.Texture = new THREE.CanvasTexture(cloudCanvas);
  cloudsMap.colorSpace = THREE.SRGBColorSpace;
  const bumpMap: THREE.Texture = new THREE.CanvasTexture(bumpCanvas);
  const specularMap: THREE.Texture = new THREE.CanvasTexture(specCanvas);

  const bundle: EarthTextureBundle = {
    dayMap,
    nightMap,
    cloudsMap,
    bumpMap,
    specularMap,
    resolution: { width, height },
    dispose: () => {
      dayMap.dispose();
      nightMap.dispose();
      cloudsMap.dispose();
      bumpMap.dispose();
      specularMap.dispose();
    },
  };

  textureCache.set(quality, bundle);

  // Upgrade textures asynchronously with local NASA Blue Marble / Black Marble / Topology / Clouds
  const textureSources: Array<{
    url: string;
    target: THREE.Texture;
    isSrgb: boolean;
  }> = [
    { url: '/textures/earth_day.jpg', target: dayMap, isSrgb: true },
    { url: '/textures/earth_night.jpg', target: nightMap, isSrgb: true },
    { url: '/textures/earth_bump.png', target: bumpMap, isSrgb: false },
    { url: '/textures/earth_specular.jpg', target: specularMap, isSrgb: false },
    { url: '/textures/earth_clouds.png', target: cloudsMap, isSrgb: true },
  ];

  let completed = 0;
  const maxWidth = quality === 'high' ? 4096 : quality === 'balanced' ? 2048 : 1024;

  textureSources.forEach(({ url, target, isSrgb }) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.width > maxWidth) {
        const scale = maxWidth / img.width;
        const resized = document.createElement('canvas');
        resized.width = maxWidth;
        resized.height = Math.round(img.height * scale);
        const rctx = resized.getContext('2d');
        if (rctx) {
          rctx.drawImage(img, 0, 0, resized.width, resized.height);
          target.image = resized;
        } else {
          target.image = img;
        }
      } else {
        target.image = img;
      }
      if (isSrgb) {
        target.colorSpace = THREE.SRGBColorSpace;
      }
      target.wrapS = THREE.RepeatWrapping;
      target.wrapT = THREE.ClampToEdgeWrapping;
      target.needsUpdate = true;

      completed += 1;
      onProgress?.(Math.min(100, Math.round(25 + (completed / textureSources.length) * 75)));
    };
    img.onerror = () => {
      completed += 1;
      onProgress?.(Math.min(100, Math.round(25 + (completed / textureSources.length) * 75)));
    };
    img.src = url;
  });

  onProgress?.(25);
  return bundle;
}
