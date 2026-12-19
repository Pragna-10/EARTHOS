import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { Atmosphere } from './Atmosphere';
import { CameraController } from './CameraController';
import { Clouds } from './Clouds';
import {
  EARTH_RADIUS,
  identifyRegion,
  screenToLatLng,
  vector3ToLatLng,
} from './CoordinateSystem';
import { EarthMaterial } from './EarthMaterial';
import { GeographicGrid } from './GeographicGrid';
import {
  ArcConnections,
  ClickedLocationPin,
  GeographicMarkerPoint,
} from './GeographicMarker';
import { Starfield } from './Starfield';
import { SunLighting } from './SunLighting';
import { loadEarthTextures } from './TextureManager';

export function Earth() {
  const { camera, gl } = useThree();

  const markers = useEarthOSStore((s) => s.markers);
  const categoryFilter = useEarthOSStore((s) => s.categoryFilter);
  const selectedMarkerId = useEarthOSStore((s) => s.selectedMarkerId);
  const clickedLocation = useEarthOSStore((s) => s.clickedLocation);
  const selectMarker = useEarthOSStore((s) => s.selectMarker);
  const setClickedLocation = useEarthOSStore((s) => s.setClickedLocation);
  const flyToCoordinates = useEarthOSStore((s) => s.flyToCoordinates);
  const setCursorCoords = useEarthOSStore((s) => s.setCursorCoords);
  const setTextureLoadProgress = useEarthOSStore((s) => s.setTextureLoadProgress);

  const layers = useEarthOSStore((s) => s.layers);
  const globeMode = useEarthOSStore((s) => s.globeMode);
  const settings = useEarthOSStore((s) => s.settings);
  const timelineHourOffset = useEarthOSStore((s) => s.timelineHourOffset);
  const sunAngleOffsetDeg = useEarthOSStore((s) => s.sunAngleOffsetDeg);

  const segments =
    settings.qualityPreset === 'high' ? 72 : settings.qualityPreset === 'balanced' ? 56 : 36;

  const textures = useMemo(
    () => loadEarthTextures(settings.qualityPreset, setTextureLoadProgress),
    [settings.qualityPreset, setTextureLoadProgress]
  );

  // Sun direction vector derived from timeline + configurable offset
  const sunDirection = useMemo(() => {
    const baseAngle = ((12 + timelineHourOffset) / 24) * Math.PI * 2;
    const offsetRad = THREE.MathUtils.degToRad(sunAngleOffsetDeg);
    const angle = baseAngle + offsetRad;
    return new THREE.Vector3(Math.cos(angle), 0.24, Math.sin(angle)).normalize();
  }, [timelineHourOffset, sunAngleOffsetDeg]);

  const visibleMarkers = useMemo(() => {
    if (categoryFilter === 'all') return markers;
    return markers.filter((m) => m.category === categoryFilter);
  }, [markers, categoryFilter]);

  const handleGlobeClick = (clientX: number, clientY: number, isDoubleClick: boolean) => {
    const rect = gl.domElement.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const coords = screenToLatLng(ndcX, ndcY, camera, EARTH_RADIUS);
    if (!coords) return;

    const region = identifyRegion(coords.lat, coords.lon);
    setClickedLocation({
      coordinates: coords,
      region,
      timestampUtc: new Date().toISOString().slice(11, 19) + ' UTC',
    });
    flyToCoordinates(coords.lat, coords.lon, isDoubleClick ? 2.95 : 3.85);
  };

  return (
    <>
      <color attach="background" args={['#03060c']} />

      <SunLighting sunDirection={sunDirection} dayNightEnabled={layers.dayNightLighting} />
      <Starfield quality={settings.qualityPreset} />

      {/* Primary Earth Sphere */}
      {layers.surface && (
        <mesh
          onPointerMove={(e) => {
            setCursorCoords(vector3ToLatLng(e.point));
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta <= 4) {
              handleGlobeClick(e.clientX, e.clientY, false);
            }
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleGlobeClick(e.clientX, e.clientY, true);
          }}
        >
          <sphereGeometry args={[EARTH_RADIUS, segments, segments]} />
          <EarthMaterial
            textures={textures}
            sunDirection={sunDirection}
            dayNightEnabled={layers.dayNightLighting}
            cityLightsEnabled={layers.cityLights}
            visualMode={globeMode}
          />
        </mesh>
      )}

      {/* Rotating Cloud Layer */}
      {layers.clouds && <Clouds cloudsMap={textures.cloudsMap} segments={Math.max(32, segments - 8)} />}

      {/* Geographic Grid (Graticule, Equator, Prime Meridian) */}
      {(layers.graticule || layers.equator || layers.primeMeridian) && (
        <GeographicGrid
          showGraticule={layers.graticule}
          showEquator={layers.equator}
          showPrimeMeridian={layers.primeMeridian}
          opacity={settings.gridOpacity}
        />
      )}

      {/* Atmospheric Fresnel Rim */}
      {layers.atmosphere && (
        <Atmosphere intensity={settings.atmosphereIntensity} segments={segments} />
      )}

      {/* Data Visualization Layer: Markers, Arcs, Clicked Location */}
      {layers.markers && (
        <group>
          {visibleMarkers.map((marker) => (
            <GeographicMarkerPoint
              key={marker.id}
              marker={marker}
              isSelected={marker.id === selectedMarkerId}
              onSelect={() => selectMarker(marker.id, true)}
            />
          ))}
        </group>
      )}

      {layers.arcs && <ArcConnections markers={visibleMarkers} />}
      {clickedLocation && <ClickedLocationPin location={clickedLocation} />}

      <CameraController />
    </>
  );
}
