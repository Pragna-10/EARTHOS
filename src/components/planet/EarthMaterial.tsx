import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { GlobeVisualMode } from '../../types/earthos';
import type { EarthTextureBundle } from './TextureManager';

interface EarthMaterialProps {
  textures: EarthTextureBundle;
  sunDirection: THREE.Vector3;
  dayNightEnabled: boolean;
  cityLightsEnabled: boolean;
  visualMode: GlobeVisualMode;
}

const MODE_INDEX: Record<GlobeVisualMode, number> = {
  natural: 0,
  thermal: 1,
  topographic: 2,
  vegetation: 3,
  night: 4,
  hydrology: 5,
  tactical: 6,
};

const VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform sampler2D uSpecularMap;
  uniform sampler2D uBumpMap;
  uniform vec3 uSunDir;
  uniform float uDayNightEnabled;
  uniform float uCityLightsEnabled;
  uniform float uVisualMode;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  vec3 thermalRamp(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 c0 = vec3(0.08, 0.16, 0.48); // Cold / Polar
    vec3 c1 = vec3(0.02, 0.71, 0.83); // Cool / Temperate
    vec3 c2 = vec3(0.92, 0.70, 0.03); // Warm
    vec3 c3 = vec3(0.98, 0.45, 0.09); // Hot
    vec3 c4 = vec3(0.94, 0.22, 0.22); // Extreme
    if (t < 0.25) return mix(c0, c1, t / 0.25);
    if (t < 0.50) return mix(c1, c2, (t - 0.25) / 0.25);
    if (t < 0.75) return mix(c2, c3, (t - 0.50) / 0.25);
    return mix(c3, c4, (t - 0.75) / 0.25);
  }

  vec3 topoRamp(float elev, float isOcean) {
    if (isOcean > 0.55) {
      return mix(vec3(0.01, 0.06, 0.18), vec3(0.05, 0.36, 0.55), clamp(elev * 1.4, 0.0, 1.0));
    }
    vec3 low = vec3(0.08, 0.34, 0.20);
    vec3 mid = vec3(0.55, 0.48, 0.22);
    vec3 high = vec3(0.52, 0.27, 0.12);
    vec3 peak = vec3(0.90, 0.94, 0.98);
    if (elev < 0.35) return mix(low, mid, elev / 0.35);
    if (elev < 0.72) return mix(mid, high, (elev - 0.35) / 0.37);
    return mix(high, peak, (elev - 0.72) / 0.28);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPosition);

    vec3 dayColor = texture2D(uDayMap, vUv).rgb;
    vec3 nightLights = texture2D(uNightMap, vUv).rgb;
    float specMask = texture2D(uSpecularMap, vUv).r;
    float bump = texture2D(uBumpMap, vUv).r;

    float ndotl = dot(N, L);
    float dayFactor = uDayNightEnabled < 0.5 ? 1.0 : smoothstep(-0.16, 0.22, ndotl);
    float nightMask = uDayNightEnabled < 0.5 ? 0.0 : (1.0 - smoothstep(-0.18, 0.12, ndotl));
    float diffuse = uDayNightEnabled < 0.5 ? 1.05 : (max(ndotl, 0.0) * 1.12 + 0.08);

    vec3 H = normalize(L + V);
    float specAngle = max(dot(N, H), 0.0);
    float specular = pow(specAngle, 42.0) * specMask * 0.45;

    // Mode 1: Thermal / LST Infrared
    if (uVisualMode > 0.5 && uVisualMode < 1.5) {
      float latFactor = 1.0 - abs(vUv.y * 2.0 - 1.0);
      float aridity = clamp((dayColor.r - dayColor.b) * 1.6, 0.0, 0.45);
      float solarBoost = max(ndotl, -0.2) * 0.22;
      float oceanDamp = specMask * 0.24;
      float thermalVal = latFactor * 0.68 + aridity + solarBoost - bump * 0.28 - oceanDamp;
      vec3 ir = thermalRamp(thermalVal);
      // Subtle coastline & terrain relief
      ir *= (0.82 + bump * 0.3);
      if (specMask > 0.5) ir = mix(ir, vec3(0.04, 0.15, 0.38), 0.42);
      vec3 cityGlow = nightLights * uCityLightsEnabled * 0.45;
      gl_FragColor = vec4(ir + cityGlow, 1.0);
      return;
    }

    // Mode 2: Topographic & Bathymetric Hypsometry
    if (uVisualMode > 1.5 && uVisualMode < 2.5) {
      vec3 hypso = topoRamp(bump, specMask);
      float contour = smoothstep(0.04, 0.0, abs(fract(bump * 14.0) - 0.5));
      hypso = mix(hypso, vec3(0.85, 0.95, 1.0), contour * 0.16);
      vec3 litTopo = hypso * (0.35 + max(ndotl, 0.0) * 0.9 + bump * 0.25);
      gl_FragColor = vec4(litTopo, 1.0);
      return;
    }

    // Mode 3: NDVI / Biosphere Vegetation
    if (uVisualMode > 2.5 && uVisualMode < 3.5) {
      float greenness = clamp((dayColor.g - dayColor.r * 0.85) / (dayColor.g + dayColor.r + 0.08) * 1.8 + 0.25, 0.0, 1.0);
      vec3 vegColor = mix(vec3(0.48, 0.34, 0.16), vec3(0.06, 0.72, 0.44), greenness);
      if (specMask > 0.5) {
        vegColor = vec3(0.02, 0.07, 0.15);
      }
      vec3 litVeg = vegColor * (0.4 + 0.75 * dayFactor) + nightLights * nightMask * uCityLightsEnabled * 0.35;
      gl_FragColor = vec4(litVeg, 1.0);
      return;
    }

    // Mode 4: Nighttime Telemetry (Black Marble)
    if (uVisualMode > 3.5 && uVisualMode < 4.5) {
      vec3 baseDark = dayColor * vec3(0.07, 0.11, 0.20);
      vec3 cities = nightLights * 1.95;
      float coastEdge = abs(specMask - 0.5) < 0.28 ? 0.14 : 0.0;
      vec3 nightFinal = baseDark + cities + vec3(0.05, 0.45, 0.75) * coastEdge;
      gl_FragColor = vec4(nightFinal, 1.0);
      return;
    }

    // Mode 5: Hydrology & Ocean Currents
    if (uVisualMode > 4.5 && uVisualMode < 5.5) {
      vec3 landMuted = dayColor * vec3(0.18, 0.24, 0.30);
      vec3 oceanHydro = mix(vec3(0.02, 0.14, 0.36), vec3(0.06, 0.76, 0.88), clamp(bump * 1.3, 0.0, 1.0));
      vec3 hydro = mix(landMuted, oceanHydro, smoothstep(0.25, 0.65, specMask));
      hydro += vec3(0.4, 0.9, 1.0) * specular * 0.6;
      gl_FragColor = vec4(hydro * (0.45 + 0.65 * dayFactor), 1.0);
      return;
    }

    // Mode 6: Tactical HUD / Contour Radar
    if (uVisualMode > 5.5) {
      float contour = smoothstep(0.06, 0.0, abs(fract(bump * 18.0) - 0.5));
      float coast = smoothstep(0.32, 0.0, abs(specMask - 0.5));
      vec3 tacBase = specMask > 0.5 ? vec3(0.01, 0.03, 0.08) : vec3(0.03, 0.09, 0.16);
      vec3 tacGlow = vec3(0.13, 0.83, 0.93) * (contour * 0.48 + coast * 0.75);
      vec3 tacCities = nightLights * vec3(0.2, 0.9, 1.0) * 0.6;
      gl_FragColor = vec4(tacBase + tacGlow + tacCities, 1.0);
      return;
    }

    // Mode 0: Natural Earth (NASA Blue Marble + Black Marble)
    dayColor *= (0.9 + bump * 0.18);
    if (uDayNightEnabled < 0.5) {
      vec3 lit = dayColor * 1.05 + vec3(0.35, 0.65, 0.9) * specular * 0.5;
      gl_FragColor = vec4(lit, 1.0);
      return;
    }

    float terminatorGlow = exp(-pow(ndotl * 6.5, 2.0)) * 0.12;
    vec3 dayLit = dayColor * diffuse + vec3(0.55, 0.8, 1.0) * specular * dayFactor;
    vec3 nightBase = dayColor * vec3(0.05, 0.08, 0.15);
    vec3 cityGlow = nightLights * nightMask * uCityLightsEnabled * 1.45;

    vec3 finalColor = mix(nightBase + cityGlow, dayLit, dayFactor);
    finalColor += vec3(0.95, 0.55, 0.25) * terminatorGlow;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export function EarthMaterial({
  textures,
  sunDirection,
  dayNightEnabled,
  cityLightsEnabled,
  visualMode,
}: EarthMaterialProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uDayMap: { value: textures.dayMap },
      uNightMap: { value: textures.nightMap },
      uSpecularMap: { value: textures.specularMap },
      uBumpMap: { value: textures.bumpMap },
      uSunDir: { value: new THREE.Vector3(1, 0.2, 0).normalize() },
      uDayNightEnabled: { value: 1.0 },
      uCityLightsEnabled: { value: 1.0 },
      uVisualMode: { value: 0.0 },
    }),
    [textures]
  );

  useFrame(() => {
    if (!matRef.current) return;
    matRef.current.uniforms.uSunDir.value.copy(sunDirection);
    matRef.current.uniforms.uDayNightEnabled.value = dayNightEnabled ? 1.0 : 0.0;
    matRef.current.uniforms.uCityLightsEnabled.value = cityLightsEnabled ? 1.0 : 0.0;
    matRef.current.uniforms.uVisualMode.value = MODE_INDEX[visualMode] ?? 0;
  });

  return (
    <shaderMaterial
      ref={matRef}
      vertexShader={VERTEX_SHADER}
      fragmentShader={FRAGMENT_SHADER}
      uniforms={uniforms}
    />
  );
}
