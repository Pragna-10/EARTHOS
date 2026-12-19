import { Html, Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { HOOGHLY_RIVER_LATLON, latLonToKolkataKm } from '../../data/kolkataFallback';
import { getKolkataMapTexture, MAP_CENTER_X_KM, MAP_CENTER_Z_KM, MAP_HEIGHT_KM, MAP_WIDTH_KM } from './KolkataMapTexture';
import { usePredictStore } from '../../store/usePredictStore';
import { useSensorGridStore } from '../../store/useSensorGridStore';
import { useUrbanVerseStore } from '../../store/useUrbanVerseStore';
import type { HeatmapDisplayMode } from '../../types/urbanverse';

function temperatureToColor(tempC: number): string {
  // Dark blue -> Cyan -> Yellow -> Orange -> Red
  const t = THREE.MathUtils.clamp((tempC - 31.5) / 7.5, 0, 1);
  const c = new THREE.Color();
  if (t < 0.25) {
    c.lerpColors(new THREE.Color('#1e3a8a'), new THREE.Color('#06b6d4'), t / 0.25);
  } else if (t < 0.5) {
    c.lerpColors(new THREE.Color('#06b6d4'), new THREE.Color('#eab308'), (t - 0.25) / 0.25);
  } else if (t < 0.75) {
    c.lerpColors(new THREE.Color('#eab308'), new THREE.Color('#f97316'), (t - 0.5) / 0.25);
  } else {
    c.lerpColors(new THREE.Color('#f97316'), new THREE.Color('#ef4444'), (t - 0.75) / 0.25);
  }
  return `#${c.getHexString()}`;
}

function deltaToColor(deltaC: number): string {
  if (deltaC <= -1.2) return '#10b981';
  if (deltaC <= -0.5) return '#22d3ee';
  if (deltaC < -0.05) return '#38bdf8';
  if (deltaC > 0.2) return '#f97316';
  return '#1e293b';
}

function CityCameraController() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const localities = useUrbanVerseStore((s) => s.localities);
  const selectedLocalityId = useUrbanVerseStore((s) => s.selectedLocalityId);
  const targetRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    const loc = localities.find((l) => l.id === selectedLocalityId);
    if (!loc) return;
    const { x_km, z_km } = latLonToKolkataKm(loc.center_lat, loc.center_lon);
    targetRef.current = new THREE.Vector3(x_km, 0, z_km);
  }, [selectedLocalityId, localities]);

  useFrame((_, delta) => {
    if (targetRef.current && controlsRef.current) {
      controlsRef.current.target.lerp(targetRef.current, Math.min(1, delta * 4.2));
      controlsRef.current.update();
      if (controlsRef.current.target.distanceTo(targetRef.current) < 0.04) {
        targetRef.current = null;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.06}
      minDistance={3.0}
      maxDistance={28.0}
      maxPolarAngle={Math.PI / 2 - 0.08}
      minPolarAngle={0.18}
      onStart={() => {
        targetRef.current = null;
      }}
    />
  );
}

function KolkataScene() {
  const localities = useUrbanVerseStore((s) => s.localities);
  const selectedLocalityId = useUrbanVerseStore((s) => s.selectedLocalityId);
  const setSelectedLocality = useUrbanVerseStore((s) => s.setSelectedLocality);
  const buildings = useUrbanVerseStore((s) => s.buildings);
  const thermalCells = useUrbanVerseStore((s) => s.thermalCells);
  const airQuality = useUrbanVerseStore((s) => s.airQuality);
  const layers = useUrbanVerseStore((s) => s.layers);
  const heatmapMode: HeatmapDisplayMode = useUrbanVerseStore((s) => s.heatmapMode);
  const simulationParams = useUrbanVerseStore((s) => s.simulationParams);
  const activeSimulation = useUrbanVerseStore((s) => s.activeSimulation);
  const sensorDevices = useSensorGridStore((s) => s.devices);
  const predictionMap = usePredictStore((s) => s.predictionMap);

  const [hoveredAqId, setHoveredAqId] = useState<string | null>(null);
  const [hoveredSensorId, setHoveredSensorId] = useState<string | null>(null);

  const mapTexture = useMemo(() => getKolkataMapTexture(), []);

  // Hooghly River real geographic course (Dakshineswar -> Howrah Bridge -> Vidyasagar Setu -> Garden Reach)
  const riverPoints = useMemo(
    () =>
      HOOGHLY_RIVER_LATLON.map(([lat, lon]) => {
        const { x_km, z_km } = latLonToKolkataKm(lat, lon);
        return new THREE.Vector3(x_km, 0.02, z_km);
      }),
    []
  );

  // Major arterial road & bridge corridors in Kolkata (real lat/lon -> local km)
  const roadCorridors = useMemo(() => {
    const toVecs = (coords: Array<[number, number]>, y = 0.03) =>
      coords.map(([lat, lon]) => {
        const { x_km, z_km } = latLonToKolkataKm(lat, lon);
        return new THREE.Vector3(x_km, y, z_km);
      });
    return [
      // EM Bypass (North-South east corridor to Garia)
      toVecs([[22.640, 88.404], [22.575, 88.403], [22.515, 88.399], [22.465, 88.391]]),
      // AJC Bose / Park Street / Maidan E-W
      toVecs([[22.5567, 88.3283], [22.554, 88.347], [22.5515, 88.3532], [22.553, 88.382], [22.554, 88.402]]),
      // VIP Road -> NSCBI Airport (Dum Dum)
      toVecs([[22.596, 88.392], [22.625, 88.408], [22.642, 88.419], [22.654, 88.446]]),
      // Salt Lake -> New Town Biswa Bangla Sarani
      toVecs([[22.5867, 88.417], [22.592, 88.474], [22.570, 88.478]]),
      // Howrah Station -> Howrah Bridge (Rabindra Setu) -> MG Road / Central Kolkata
      toVecs([[22.5839, 88.3426], [22.5851, 88.3468], [22.582, 88.3639], [22.567, 88.371]]),
      // Esplanade -> Diamond Harbour Rd -> Behala
      toVecs([[22.5626, 88.351], [22.536, 88.332], [22.5015, 88.318]]),
    ];
  }, []);

  // Dynamic tree canopy nodes (base parks + simulated tree cover expansion)
  const treeCanopyNodes = useMemo(() => {
    const baseTrees: Array<{ x: number; z: number; scale: number }> = [
      // Maidan green belt
      { x: -1.4, z: 1.0, scale: 1.3 },
      { x: -1.0, z: 1.5, scale: 1.1 },
      { x: -1.6, z: 1.9, scale: 1.2 },
      // Salt Lake Central Park
      { x: 5.2, z: -1.3, scale: 1.25 },
      { x: 5.8, z: -1.7, scale: 1.1 },
      // New Town Eco Park
      { x: 10.5, z: -2.4, scale: 1.4 },
      { x: 11.1, z: -1.8, scale: 1.2 },
    ];

    const extraCount = Math.round(simulationParams.tree_cover_delta_pct * 2.5);
    const extras: Array<{ x: number; z: number; scale: number }> = [];
    for (let i = 0; i < extraCount; i++) {
      const cell = thermalCells[(i * 7) % thermalCells.length];
      if (!cell) continue;
      if (
        simulationParams.target_locality_id &&
        cell.locality_id !== simulationParams.target_locality_id &&
        i % 3 !== 0
      ) {
        continue;
      }
      extras.push({
        x: cell.x_km + ((i % 3) - 1) * 0.28,
        z: cell.z_km + (((i + 1) % 3) - 1) * 0.28,
        scale: 0.75 + (i % 4) * 0.12,
      });
    }
    return [...baseTrees, ...extras];
  }, [simulationParams.tree_cover_delta_pct, simulationParams.target_locality_id, thermalCells]);

  const densityHeightMult =
    simulationParams.building_density_mode === 'low'
      ? 0.65
      : simulationParams.building_density_mode === 'medium'
        ? 1.2
        : simulationParams.building_density_mode === 'high'
          ? 1.5
          : 1.0;

  const roofColor = useMemo(() => {
    const t = simulationParams.cool_roof_pct / 100;
    const base = new THREE.Color('#1e293b');
    const cool = new THREE.Color('#e0f2fe');
    return `#${base.lerp(cool, t).getHexString()}`;
  }, [simulationParams.cool_roof_pct]);

  return (
    <>
      <color attach="background" args={['#03060c']} />
      <ambientLight intensity={0.55} color="#cbd5e1" />
      <directionalLight position={[14, 22, 10]} intensity={1.35} color="#f8fafc" />
      <directionalLight position={[-12, 10, -10]} intensity={0.4} color="#38bdf8" />

      {/* Georeferenced OSM / Scientific Ground Base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[MAP_CENTER_X_KM, -0.02, MAP_CENTER_Z_KM]}>
        <planeGeometry args={[MAP_WIDTH_KM, MAP_HEIGHT_KM]} />
        <meshBasicMaterial map={mapTexture} />
      </mesh>
      <gridHelper args={[28, 28, '#0e7490', '#0c192c']} position={[MAP_CENTER_X_KM, 0.002, MAP_CENTER_Z_KM]} />

      {/* Water Bodies: Hooghly River & East Kolkata Wetlands */}
      {layers.water && (
        <group>
          <Line points={riverPoints} color="#0284c7" lineWidth={16} transparent opacity={0.75} />
          {/* East Kolkata Wetlands */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[7.8, 0.012, 3.2]}
            scale={simulationParams.water_restoration ? [1.35, 1.35, 1] : [1, 1, 1]}
          >
            <circleGeometry args={[1.65, 24]} />
            <meshStandardMaterial color="#0369a1" transparent opacity={0.62} roughness={0.2} />
          </mesh>
          {simulationParams.water_restoration && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.2, 0.014, -4.5]}>
              <circleGeometry args={[0.9, 20]} />
              <meshStandardMaterial color="#0ea5e9" transparent opacity={0.55} roughness={0.2} />
            </mesh>
          )}
        </group>
      )}

      {/* Road Network */}
      {layers.roads && (
        <group>
          {roadCorridors.map((pts, idx) => (
            <Line
              key={idx}
              points={pts}
              color="#38bdf8"
              lineWidth={1.6}
              transparent
              opacity={0.42}
            />
          ))}
        </group>
      )}

      {/* Thermal / UHI Heatmap Overlay */}
      {layers.temperature && (
        <group position={[0, 0.018, 0]}>
          {thermalCells.map((cell, idx) => {
            let color = temperatureToColor(cell.lst_c);
            if (heatmapMode === 'simulated' && activeSimulation) {
              const simVal = activeSimulation.simulated_cell_lst_c[idx] ?? cell.lst_c;
              color = temperatureToColor(simVal);
            } else if (heatmapMode === 'difference' && activeSimulation) {
              const delta = activeSimulation.cell_deltas_c[idx] ?? 0;
              color = deltaToColor(delta);
            }
            return (
              <mesh
                key={`${cell.row}-${cell.col}`}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[cell.x_km, 0, cell.z_km]}
              >
                <planeGeometry args={[1.18, 1.24]} />
                <meshBasicMaterial color={color} transparent opacity={0.42} depthWrite={false} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* 3D Extruded Buildings */}
      {layers.buildings && (
        <group>
          {buildings.map((b) => {
            const inTarget =
              !simulationParams.target_locality_id ||
              b.locality_id === simulationParams.target_locality_id;
            const hMult = inTarget ? densityHeightMult : 1.0;
            // Scale: 1 unit = 1 km horizontally, vertical exaggerated 12x for legible urban skyline
            const w = (b.width_m / 1000) * 2.8;
            const d = (b.depth_m / 1000) * 2.8;
            const h = Math.max(0.08, (b.height_m / 1000) * 14.0 * hMult);

            return (
              <group key={b.id} position={[b.x_km, 0, b.z_km]}>
                <mesh position={[0, h / 2, 0]}>
                  <boxGeometry args={[w, h, d]} />
                  <meshStandardMaterial
                    color={b.land_use === 'commercial' ? '#1e3a5f' : '#16243b'}
                    roughness={0.65}
                    metalness={0.25}
                  />
                </mesh>
                {/* Roof Cap (reflects Cool Roof simulation) */}
                <mesh position={[0, h + 0.008, 0]}>
                  <boxGeometry args={[w * 0.96, 0.015, d * 0.96]} />
                  <meshStandardMaterial
                    color={inTarget ? roofColor : '#1e293b'}
                    roughness={simulationParams.cool_roof_pct > 25 ? 0.25 : 0.8}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* Vegetation & Proposed Green Corridors */}
      {layers.vegetation && (
        <group>
          {treeCanopyNodes.map((t, i) => (
            <mesh key={i} position={[t.x, 0.08 * t.scale, t.z]}>
              <coneGeometry args={[0.11 * t.scale, 0.22 * t.scale, 6]} />
              <meshStandardMaterial color="#10b981" roughness={0.85} />
            </mesh>
          ))}
          {simulationParams.green_corridors && (
            <Line
              points={[
                new THREE.Vector3(-1.4, 0.05, 1.0),
                new THREE.Vector3(1.8, 0.05, 0.4),
                new THREE.Vector3(5.2, 0.05, -1.3),
                new THREE.Vector3(10.5, 0.05, -2.4),
              ]}
              color="#34d399"
              lineWidth={5}
              transparent
              opacity={0.8}
            />
          )}
        </group>
      )}

      {/* Air Quality Station Beacons */}
      {layers.airQuality && (
        <group>
          {airQuality.map((st) => {
            const { x_km, z_km } = latLonToKolkataKm(st.lat, st.lon);
            const color = st.aqi > 180 ? '#ef4444' : st.aqi > 140 ? '#f59e0b' : '#22d3ee';
            return (
              <group key={st.id} position={[x_km, 0, z_km]}>
                <mesh
                  position={[0, 0.45, 0]}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHoveredAqId(st.id);
                  }}
                  onPointerOut={() => setHoveredAqId(null)}
                >
                  <cylinderGeometry args={[0.04, 0.04, 0.9, 8]} />
                  <meshBasicMaterial color={color} transparent opacity={0.85} />
                </mesh>
                {hoveredAqId === st.id && (
                  <Html position={[0, 1.05, 0]} style={{ pointerEvents: 'none' }}>
                    <div className="rounded border border-amber-400/40 bg-[#070d19]/95 px-2 py-1 font-mono text-[10px] text-slate-100 whitespace-nowrap shadow-lg">
                      <div className={st.measurement_type === 'OBSERVED' ? 'text-emerald-300' : 'text-amber-300'}>
                        {st.name} ({st.measurement_type === 'OBSERVED' ? 'LIVE' : 'DEMO'})
                      </div>
                      <div>
                        AQI {st.aqi} • PM2.5 {st.pm25} µg/m³
                      </div>
                    </div>
                  </Html>
                )}
              </group>
            );
          })}
        </group>
      )}

      {/* SensorGrid Physical & Demo Nodes */}
      {layers.sensors && (
        <group>
          {sensorDevices.map((dev) => {
            const { x_km, z_km } = latLonToKolkataKm(dev.latitude, dev.longitude);
            const temp = dev.latest_measurement?.calibrated_temperature_c ?? 32.0;
            const color = dev.status === 'offline' ? '#64748b' : temp >= 34 ? '#ef4444' : temp >= 32.5 ? '#f59e0b' : '#10b981';
            return (
              <group key={dev.device_id} position={[x_km, 0, z_km]}>
                <mesh
                  position={[0, 0.38, 0]}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHoveredSensorId(dev.device_id);
                  }}
                  onPointerOut={() => setHoveredSensorId(null)}
                >
                  <octahedronGeometry args={[0.14, 0]} />
                  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
                </mesh>
                {hoveredSensorId === dev.device_id && (
                  <Html position={[0, 0.72, 0]} style={{ pointerEvents: 'none' }}>
                    <div className="rounded border border-cyan-400/45 bg-[#070d19]/95 px-2 py-1 font-mono text-[10px] text-slate-100 whitespace-nowrap shadow-lg">
                      <div className="text-cyan-300">
                        {dev.device_id} ({dev.is_demo_device ? 'DEMO' : 'PHYSICAL'})
                      </div>
                      <div>
                        {dev.latest_measurement
                          ? `${dev.latest_measurement.calibrated_temperature_c.toFixed(1)}°C • ${dev.latest_measurement.calibrated_humidity_percent.toFixed(0)}% RH`
                          : 'OFFLINE / NO DATA'}
                      </div>
                    </div>
                  </Html>
                )}
              </group>
            );
          })}
        </group>
      )}

      {/* EARTHOS PREDICT Spatial ML Overlay */}
      {layers.prediction && predictionMap && (
        <group position={[0, 0.024, 0]}>
          {predictionMap.cells.map((cell) => {
            const color = temperatureToColor(cell.predicted_value);
            return (
              <mesh
                key={`pred-${cell.row}-${cell.col}`}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[cell.x_km, 0, cell.z_km]}
              >
                <planeGeometry args={[1.1, 1.16]} />
                <meshBasicMaterial color={color} transparent opacity={0.55} depthWrite={false} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Clickable Locality Pins */}
      {localities.map((loc) => {
        const { x_km, z_km } = latLonToKolkataKm(loc.center_lat, loc.center_lon);
        const isSelected = loc.id === selectedLocalityId;
        return (
          <group key={loc.id} position={[x_km, 0.04, z_km]}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                setSelectedLocality(loc.id);
              }}
            >
              <ringGeometry args={[0.22, 0.3, 24]} />
              <meshBasicMaterial
                color={isSelected ? '#22d3ee' : '#64748b'}
                side={THREE.DoubleSide}
                transparent
                opacity={isSelected ? 0.9 : 0.45}
              />
            </mesh>
            <Html position={[0, 0.32, 0]} style={{ pointerEvents: 'auto' }}>
              <button
                onClick={() => setSelectedLocality(loc.id)}
                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                    : 'border-sky-400/20 bg-[#070d19]/80 text-slate-300 hover:border-cyan-400/50'
                }`}
              >
                {loc.name}
              </button>
            </Html>
          </group>
        );
      })}

      <CityCameraController />
    </>
  );
}

export function KolkataCity3D() {
  return (
    <div className="relative h-full w-full bg-[#03060c]">
      <Canvas
        camera={{ position: [2.5, 9.5, 13.5], fov: 45, near: 0.1, far: 150 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <KolkataScene />
      </Canvas>
    </div>
  );
}
