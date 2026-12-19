import {
  Building2,
  Calendar,
  Download,
  FileText,
  History,
  Layers,
  Satellite,
  Search,
  Send,
  ZoomIn,
} from 'lucide-react';
import { useState } from 'react';
import { fetchExportGeoJson } from '../../services/satelliteService';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { STUDY_REGIONS, useSatelliteStore } from '../../store/useSatelliteStore';
import type { SatelliteMission, SpectralProduct } from '../../types/satellite';

const PRODUCTS: Array<{ id: SpectralProduct; label: string; desc: string }> = [
  { id: 'ndvi', label: 'NDVI (Vegetation)', desc: '(B08 - B04) / (B08 + B04)' },
  { id: 'ndwi', label: 'NDWI (Water)', desc: '(B03 - B08) / (B03 + B08)' },
  { id: 'lst', label: 'Land Surface Temp', desc: 'Landsat C2 L2 ST_B10 (°C)' },
  { id: 'lulc', label: 'LULC Classification', desc: '6-Class Spectral Rules' },
  { id: 'natural_color', label: 'Natural Color', desc: 'B04 / B03 / B02 RGB' },
  { id: 'false_color', label: 'False Color (NIR)', desc: 'B08 / B04 / B03 RGB' },
];

export function SatellitePage() {
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  const searchParams = useSatelliteStore((s) => s.searchParams);
  const updateSearchParams = useSatelliteStore((s) => s.updateSearchParams);
  const runSearch = useSatelliteStore((s) => s.runSearch);
  const searching = useSatelliteStore((s) => s.searching);
  const processing = useSatelliteStore((s) => s.processing);
  const comparing = useSatelliteStore((s) => s.comparing);
  const errorMsg = useSatelliteStore((s) => s.errorMsg);

  const providerName = useSatelliteStore((s) => s.providerName);
  const connectionStatus = useSatelliteStore((s) => s.connectionStatus);
  const searchNote = useSatelliteStore((s) => s.searchNote);
  const scenes = useSatelliteStore((s) => s.scenes);
  const selectedSceneId = useSatelliteStore((s) => s.selectedSceneId);
  const selectScene = useSatelliteStore((s) => s.selectScene);
  const activeProduct = useSatelliteStore((s) => s.activeProduct);
  const setActiveProduct = useSatelliteStore((s) => s.setActiveProduct);
  const activeAnalysis = useSatelliteStore((s) => s.activeAnalysis);
  const inspectedPixel = useSatelliteStore((s) => s.inspectedPixel);
  const setInspectedPixel = useSatelliteStore((s) => s.setInspectedPixel);

  const timeMachineOpen = useSatelliteStore((s) => s.timeMachineOpen);
  const setTimeMachineOpen = useSatelliteStore((s) => s.setTimeMachineOpen);
  const earlierSceneId = useSatelliteStore((s) => s.earlierSceneId);
  const laterSceneId = useSatelliteStore((s) => s.laterSceneId);
  const setEarlierSceneId = useSatelliteStore((s) => s.setEarlierSceneId);
  const setLaterSceneId = useSatelliteStore((s) => s.setLaterSceneId);
  const swipePercent = useSatelliteStore((s) => s.swipePercent);
  const setSwipePercent = useSatelliteStore((s) => s.setSwipePercent);
  const comparisonResult = useSatelliteStore((s) => s.comparisonResult);
  const runTimeMachineComparison = useSatelliteStore((s) => s.runTimeMachineComparison);
  const pushAnalysisToUrbanVerse = useSatelliteStore((s) => s.pushAnalysisToUrbanVerse);

  const [zoomScale, setZoomScale] = useState(1);

  const selectedScene = scenes.find((s) => s.scene_id === selectedSceneId) ?? null;

  const handleRasterMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeAnalysis) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / rect.height));
    const col = Math.floor(rx * activeAnalysis.width);
    const row = Math.floor(ry * activeAnalysis.height);
    const [minLon, minLat, maxLon, maxLat] = activeAnalysis.bbox;
    const lon = minLon + rx * (maxLon - minLon);
    const lat = maxLat - ry * (maxLat - minLat);
    const value = activeAnalysis.grid_values[row]?.[col] ?? null;
    setInspectedPixel({ row, col, lat, lon, value });
  };

  const handleExportGeoJson = async () => {
    if (!activeAnalysis) return;
    try {
      const geojson = await fetchExportGeoJson(activeAnalysis.analysis_id);
      const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `earthos-${activeAnalysis.product}-${activeAnalysis.acquisition_date}.geojson`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback local GeoJSON export
      const [minLon, minLat, maxLon, maxLat] = activeAnalysis.bbox;
      const fallback = {
        type: 'FeatureCollection',
        earthos_metadata: activeAnalysis.provenance,
        features: [
          {
            type: 'Feature',
            properties: {
              scene_id: activeAnalysis.scene_id,
              product: activeAnalysis.product,
              mean_value: activeAnalysis.mean_value,
            },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [minLon, minLat],
                  [maxLon, minLat],
                  [maxLon, maxLat],
                  [minLon, maxLat],
                  [minLon, minLat],
                ],
              ],
            },
          },
        ],
      };
      const blob = new Blob([JSON.stringify(fallback, null, 2)], { type: 'application/geo+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `earthos-${activeAnalysis.product}-${activeAnalysis.acquisition_date}.geojson`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleExportReport = () => {
    if (!activeAnalysis) return;
    const p = activeAnalysis.provenance;
    const lines = [
      '# EARTHOS SATELLITE INTELLIGENCE — Earth Observation Report',
      `Generated: ${new Date().toISOString()}`,
      '',
      '## Study Area & Scene Metadata',
      `- Scene ID: ${activeAnalysis.scene_id}`,
      `- Mission: ${activeAnalysis.mission}`,
      `- Acquisition Date: ${activeAnalysis.acquisition_date}`,
      `- Bounding Box: [${activeAnalysis.bbox.join(', ')}]`,
      `- Projected Area (EPSG:32645): ${activeAnalysis.total_area_km2} km²`,
      '',
      '## Analysis Summary',
      `- Product: ${activeAnalysis.product.toUpperCase()}`,
      `- Min: ${activeAnalysis.min_value} ${activeAnalysis.unit}`,
      `- Max: ${activeAnalysis.max_value} ${activeAnalysis.unit}`,
      `- Mean: ${activeAnalysis.mean_value} ${activeAnalysis.unit}`,
      `- Cloud Masked: ${activeAnalysis.cloud_masked_pct}%`,
      '',
      '## Class Distribution',
      ...activeAnalysis.class_distribution.map(
        (c) => `- ${c.label}: ${c.percentage}% (${c.area_km2} km²)`
      ),
      '',
      '## Data Provenance & Methodology',
      `- Data Source: ${p.data_source}`,
      `- Processing Level: ${p.processing_level}`,
      `- Spatial Resolution: ${p.spatial_resolution}`,
      `- Calculation Method: ${p.calculation_method}`,
      `- Cloud Masking: ${p.cloud_masking}`,
      `- Band Source Mode: ${p.band_source_mode}`,
      '',
      '## Known Scientific Limitations',
      ...p.known_limitations.map((l) => `- ${l}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `earthos-eo-report-${activeAnalysis.acquisition_date}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2">
        <div>
          <div className="flex items-center gap-2">
            <Satellite className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-xs font-semibold tracking-[0.16em] text-white">
              EARTHOS SATELLITE INTELLIGENCE
            </span>
          </div>
          <div className="font-mono text-[9px] tracking-[0.16em] text-slate-400">
            OBSERVE THE PLANET. DECODE ITS CHANGES.
          </div>
        </div>

        {/* Search Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={searchParams.city_id}
            onChange={(e) => {
              const region = STUDY_REGIONS.find((r) => r.id === e.target.value);
              if (region) updateSearchParams({ city_id: region.id, bbox: region.bbox });
            }}
            className="rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-white"
          >
            {STUDY_REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={searchParams.mission}
            onChange={(e) =>
              updateSearchParams({ mission: e.target.value as SatelliteMission })
            }
            className="rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-cyan-200"
          >
            <option value="sentinel-2-l2a">Sentinel-2 L2A</option>
            <option value="landsat-c2-l2">Landsat 8/9 C2 L2</option>
          </select>

          <input
            type="date"
            value={searchParams.start_date}
            onChange={(e) => updateSearchParams({ start_date: e.target.value })}
            className="hidden rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-slate-200 lg:block"
          />
          <input
            type="date"
            value={searchParams.end_date}
            onChange={(e) => updateSearchParams({ end_date: e.target.value })}
            className="hidden rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-slate-200 lg:block"
          />

          <button
            onClick={runSearch}
            disabled={searching}
            className="flex items-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500/20 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {searching ? 'Querying STAC...' : 'Search STAC Catalog'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
              connectionStatus === 'CONNECTED_LIVE_STAC'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
            }`}
          >
            {connectionStatus === 'CONNECTED_LIVE_STAC' ? 'LIVE STAC' : 'STAC IDLE'}
          </span>
          <button
            onClick={() => setTimeMachineOpen(!timeMachineOpen)}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] ${
              timeMachineOpen
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-sky-400/25 bg-[#040811] text-slate-200 hover:border-cyan-400/40'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Time Machine
          </button>
        </div>
      </div>

      {/* MAIN 3-COLUMN WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT: Spectral Products & STAC Scene List */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-sky-400/15 bg-[#070d19]/88 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-400 uppercase">
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            Spectral Products
          </div>
          <div className="space-y-1">
            {PRODUCTS.map((p) => (
              <button
                key={p.id}
                onClick={() => setActiveProduct(p.id)}
                className={`w-full rounded border px-2.5 py-1.5 text-left transition-colors ${
                  activeProduct === p.id
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                    : 'border-sky-400/10 bg-[#040811]/70 text-slate-300 hover:border-sky-400/30'
                }`}
              >
                <div className="font-mono text-[11px] font-medium">{p.label}</div>
                <div className="font-mono text-[9px] text-slate-400">{p.desc}</div>
              </button>
            ))}
          </div>

          <div className="mt-3 border-t border-sky-400/15 pt-2.5">
            <div className="flex justify-between font-mono text-[10px] text-slate-400">
              <span>MAX CLOUD COVER</span>
              <span className="text-cyan-300">{searchParams.max_cloud_cover}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={80}
              step={5}
              value={searchParams.max_cloud_cover}
              onChange={(e) => updateSearchParams({ max_cloud_cover: Number(e.target.value) })}
              className="mt-1 h-1 w-full cursor-pointer accent-cyan-400"
            />
          </div>

          {/* STAC Scenes */}
          <div className="mt-3 flex min-h-0 flex-1 flex-col border-t border-sky-400/15 pt-2.5">
            <div className="mb-1.5 font-mono text-[10px] text-slate-400 uppercase">
              Acquisitions ({scenes.length})
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {scenes.length === 0 ? (
                <div className="rounded border border-sky-400/10 bg-[#040811] p-2.5 text-[11px] text-slate-400">
                  {searchNote}
                </div>
              ) : (
                scenes.map((sc) => (
                  <button
                    key={sc.scene_id}
                    onClick={() => selectScene(sc.scene_id)}
                    className={`w-full rounded border p-2 text-left transition-colors ${
                      sc.scene_id === selectedSceneId
                        ? 'border-cyan-400/55 bg-cyan-500/15 text-white'
                        : 'border-sky-400/10 bg-[#040811]/75 text-slate-300 hover:border-sky-400/30'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-cyan-300">{sc.acquisition_date}</span>
                      <span className="text-amber-300">{sc.cloud_cover_pct}% cloud</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[9px] text-slate-400">
                      {sc.scene_id}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* CENTER: Raster Viewer / Time Machine */}
        <main className="earthos-grid-bg relative flex min-w-0 flex-1 flex-col items-center justify-center overflow-auto p-4">
          {errorMsg && (
            <div className="mb-3 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-mono text-xs text-amber-200">
              {errorMsg}
            </div>
          )}

          {timeMachineOpen && scenes.length >= 2 ? (
            <div className="w-full max-w-3xl space-y-3 rounded border border-amber-500/30 bg-[#070d19]/92 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 pb-2">
                <span className="font-mono text-xs font-semibold text-amber-300 uppercase">
                  EARTHOS TIME MACHINE — Change Detection
                </span>
                <button
                  onClick={runTimeMachineComparison}
                  disabled={comparing}
                  className="rounded border border-cyan-400/50 bg-cyan-500/20 px-3 py-1 font-mono text-[11px] text-cyan-100 hover:bg-cyan-500/30"
                >
                  {comparing ? 'Computing Delta...' : 'Compute Change Map'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-[9px] text-slate-400 uppercase">Earlier Scene</label>
                  <select
                    value={earlierSceneId ?? ''}
                    onChange={(e) => setEarlierSceneId(e.target.value)}
                    className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-white"
                  >
                    {scenes.map((s) => (
                      <option key={s.scene_id} value={s.scene_id}>
                        {s.acquisition_date} ({s.cloud_cover_pct}% cloud)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-mono text-[9px] text-slate-400 uppercase">Later Scene</label>
                  <select
                    value={laterSceneId ?? ''}
                    onChange={(e) => setLaterSceneId(e.target.value)}
                    className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-white"
                  >
                    {scenes.map((s) => (
                      <option key={s.scene_id} value={s.scene_id}>
                        {s.acquisition_date} ({s.cloud_cover_pct}% cloud)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {comparisonResult && (
                <div className="space-y-3">
                  {/* Swipe Comparison */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="relative aspect-square w-full overflow-hidden rounded border border-sky-400/25 bg-[#03060c]">
                      <img
                        src={comparisonResult.later_image_data_url}
                        alt="Later observation"
                        className="h-full w-full object-cover"
                      />
                      <div
                        className="absolute inset-y-0 left-0 overflow-hidden border-r-2 border-cyan-400"
                        style={{ width: `${swipePercent}%` }}
                      >
                        <img
                          src={comparisonResult.earlier_image_data_url}
                          alt="Earlier observation"
                          className="h-full max-w-none object-cover"
                          style={{ width: '100%' }}
                        />
                      </div>
                      <div className="absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] text-white">
                        {comparisonResult.earlier_date}
                      </div>
                      <div className="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                        {comparisonResult.later_date}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="aspect-square w-full overflow-hidden rounded border border-sky-400/25 bg-[#03060c]">
                        <img
                          src={comparisonResult.change_image_data_url}
                          alt="Change detection map"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[9px] text-slate-400">
                      <span>SWIPE COMPARISON</span>
                      <span>{swipePercent}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={swipePercent}
                      onChange={(e) => setSwipePercent(Number(e.target.value))}
                      className="mt-1 h-1 w-full cursor-pointer accent-cyan-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded border border-sky-400/15 bg-[#040811] p-2 font-mono">
                      <div className="text-[9px] text-slate-400">BUILT-UP EXP</div>
                      <div className="text-sm text-amber-300">
                        {comparisonResult.built_up_expansion_km2} km²
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/15 bg-[#040811] p-2 font-mono">
                      <div className="text-[9px] text-slate-400">VEG GAIN</div>
                      <div className="text-sm text-emerald-300">
                        {comparisonResult.vegetation_gain_km2} km²
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/15 bg-[#040811] p-2 font-mono">
                      <div className="text-[9px] text-slate-400">VEG LOSS</div>
                      <div className="text-sm text-rose-300">
                        {comparisonResult.vegetation_loss_km2} km²
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/15 bg-[#040811] p-2 font-mono">
                      <div className="text-[9px] text-slate-400">WATER CHANGE</div>
                      <div className="text-sm text-sky-300">
                        {comparisonResult.water_change_km2} km²
                      </div>
                    </div>
                  </div>
                  <p className="font-mono text-[10px] text-slate-400">{comparisonResult.caveat}</p>
                </div>
              )}
            </div>
          ) : activeAnalysis ? (
            <div className="flex flex-col items-center gap-3">
              <div className="flex w-full max-w-md items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {[1, 1.4, 1.8].map((z) => (
                    <button
                      key={z}
                      onClick={() => setZoomScale(z)}
                      className={`flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] ${
                        zoomScale === z
                          ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                          : 'border-sky-400/15 bg-[#070d19] text-slate-400'
                      }`}
                    >
                      <ZoomIn className="h-3 w-3" />
                      {z}×
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    pushAnalysisToUrbanVerse();
                    setActiveSection('urbanverse');
                  }}
                  className="flex items-center gap-1.5 rounded border border-emerald-400/45 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] text-emerald-200 hover:bg-emerald-500/25"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  View in UrbanVerse 3D
                  <Send className="h-3 w-3" />
                </button>
              </div>

              <div
                onMouseMove={handleRasterMouseMove}
                onMouseLeave={() => setInspectedPixel(null)}
                className="relative h-80 w-80 cursor-crosshair overflow-hidden rounded border border-cyan-500/35 bg-[#070d19] shadow-2xl sm:h-96 sm:w-96"
              >
                <img
                  src={activeAnalysis.image_data_url}
                  alt={`${activeAnalysis.product} raster`}
                  className="h-full w-full object-contain transition-transform duration-150"
                  style={{ transform: `scale(${zoomScale})` }}
                />
                {processing && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 font-mono text-xs text-cyan-300">
                    PROCESSING SPECTRAL BANDS...
                  </div>
                )}
              </div>

              {/* Pixel Inspector Bar */}
              <div className="w-full max-w-md rounded border border-sky-400/20 bg-[#070d19]/90 px-3 py-2 font-mono text-[11px]">
                {inspectedPixel ? (
                  <div className="flex items-center justify-between text-cyan-200">
                    <span>
                      PX [{inspectedPixel.row},{inspectedPixel.col}] •{' '}
                      {inspectedPixel.lat.toFixed(4)}°N, {inspectedPixel.lon.toFixed(4)}°E
                    </span>
                    <span className="font-semibold text-white">
                      {inspectedPixel.value === null
                        ? 'CLOUD / NODATA'
                        : `${inspectedPixel.value} ${activeAnalysis.unit}`}
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400">
                    Hover over raster to inspect pixel value & WGS84 coordinates
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-md rounded border border-sky-400/20 bg-[#070d19]/85 p-6 text-center">
              <Satellite className="mx-auto h-8 w-8 text-cyan-400" />
              <h2 className="mt-3 text-base font-semibold text-white">
                Satellite Intelligence Ready
              </h2>
              <p className="mt-1.5 text-xs text-slate-400">
                Click <span className="text-cyan-300">Search STAC Catalog</span> to retrieve real
                Sentinel-2 L2A or Landsat 8/9 acquisitions for Kolkata and compute NDVI, NDWI,
                Land Surface Temperature, or LULC classifications.
              </p>
              <button
                onClick={runSearch}
                className="mt-4 rounded border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 font-mono text-xs text-cyan-100 hover:bg-cyan-500/30"
              >
                Query Live STAC Now
              </button>
            </div>
          )}
        </main>

        {/* RIGHT: Metadata, Statistics, Provenance & Report Export */}
        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/90 p-3">
          {selectedScene && (
            <section className="rounded border border-sky-400/20 bg-[#040811]/80 p-3">
              <div className="font-mono text-[10px] text-cyan-400 uppercase">Scene Metadata</div>
              <div className="mt-1 truncate font-mono text-xs font-semibold text-white">
                {selectedScene.scene_id}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">ACQUISITION</div>
                  <div className="text-slate-100">{selectedScene.acquisition_date}</div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">CLOUD COVER</div>
                  <div className="text-amber-300">{selectedScene.cloud_cover_pct}%</div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">RESOLUTION</div>
                  <div className="text-slate-100">{selectedScene.spatial_resolution_m} m</div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">PROVIDER</div>
                  <div className="truncate text-emerald-300">{providerName}</div>
                </div>
              </div>
            </section>
          )}

          {activeAnalysis && (
            <>
              <section className="rounded border border-sky-400/20 bg-[#040811]/80 p-3">
                <div className="font-mono text-[10px] text-cyan-400 uppercase">
                  {activeAnalysis.product.toUpperCase()} Statistics
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono">
                  <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                    <div className="text-[9px] text-slate-400">MIN</div>
                    <div className="text-xs text-white">{activeAnalysis.min_value}</div>
                  </div>
                  <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                    <div className="text-[9px] text-slate-400">MEAN</div>
                    <div className="text-xs text-cyan-300">{activeAnalysis.mean_value}</div>
                  </div>
                  <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                    <div className="text-[9px] text-slate-400">MAX</div>
                    <div className="text-xs text-white">{activeAnalysis.max_value}</div>
                  </div>
                </div>
                <div className="mt-2 font-mono text-[10px] text-slate-400">
                  AOI (UTM 45N): {activeAnalysis.total_area_km2} km² • Cloud Masked:{' '}
                  {activeAnalysis.cloud_masked_pct}%
                </div>

                {activeAnalysis.class_distribution.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-sky-400/10 pt-2">
                    {activeAnalysis.class_distribution.map((cls) => (
                      <div key={cls.label} className="font-mono text-[10px]">
                        <div className="flex justify-between text-slate-200">
                          <span className="flex items-center gap-1.5 truncate">
                            <span
                              className="h-2 w-2 shrink-0 rounded-sm"
                              style={{ backgroundColor: cls.color_hex }}
                            />
                            {cls.label}
                          </span>
                          <span className="text-slate-400">
                            {cls.percentage}% ({cls.area_km2} km²)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded border border-amber-500/25 bg-[#040811]/80 p-3">
                <div className="font-mono text-[10px] text-amber-300 uppercase">
                  Data Quality & Provenance
                </div>
                <div className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                  <div>
                    <span className="text-slate-400">Method:</span>{' '}
                    {activeAnalysis.provenance.calculation_method}
                  </div>
                  <div>
                    <span className="text-slate-400">CRS:</span>{' '}
                    {activeAnalysis.provenance.projection_crs}
                  </div>
                  <div>
                    <span className="text-slate-400">Mode:</span>{' '}
                    <span className="font-mono text-amber-300">
                      {activeAnalysis.provenance.band_source_mode}
                    </span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  <button
                    onClick={handleExportGeoJson}
                    className="flex items-center justify-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/15 py-1.5 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <Download className="h-3 w-3" />
                    GeoJSON
                  </button>
                  <button
                    onClick={handleExportReport}
                    className="flex items-center justify-center gap-1 rounded border border-sky-400/30 bg-[#070d19] py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-400/40"
                  >
                    <FileText className="h-3 w-3" />
                    EO Report
                  </button>
                </div>
              </section>
            </>
          )}
        </aside>
      </div>

      {/* BOTTOM TIMELINE */}
      <footer className="flex items-center gap-2 overflow-x-auto border-t border-sky-400/15 bg-[#070d19]/92 px-3 py-2">
        <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-slate-400 uppercase">
          <Calendar className="h-3.5 w-3.5 text-cyan-400" />
          Timeline:
        </span>
        {scenes.length === 0 ? (
          <span className="font-mono text-[10px] text-slate-500">No acquisitions loaded</span>
        ) : (
          scenes.map((sc) => (
            <button
              key={sc.scene_id}
              onClick={() => selectScene(sc.scene_id)}
              className={`shrink-0 rounded border px-2 py-1 font-mono text-[10px] ${
                sc.scene_id === selectedSceneId
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                  : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
              }`}
            >
              {sc.acquisition_date}
            </button>
          ))
        )}
      </footer>
    </div>
  );
}
