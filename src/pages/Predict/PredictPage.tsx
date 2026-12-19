import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  Building2,
  FlaskConical,
  Layers,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { useEffect } from 'react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { usePredictStore } from '../../store/usePredictStore';
import type { ModelAlgorithm, PredictionCellOut, ValidationMethod } from '../../types/predict';

function getCellColor(
  cell: PredictionCellOut,
  mode: 'prediction' | 'uncertainty' | 'coverage',
  isAir: boolean
): string {
  if (mode === 'uncertainty') {
    const s = cell.uncertainty_spread;
    if (s >= 1.2) return '#ef4444';
    if (s >= 0.7) return '#f59e0b';
    if (s >= 0.35) return '#06b6d4';
    return '#10b981';
  }
  if (mode === 'coverage') {
    if (cell.support_status === 'SUPPORTED_OBSERVATION') return '#10b981';
    if (cell.support_status === 'INTERPOLATED') return '#06b6d4';
    return '#ef4444';
  }
  const base = isAir ? 29.0 : 32.0;
  const t = Math.max(0, Math.min(1, (cell.predicted_value - base) / 7.0));
  if (t > 0.75) return '#ef4444';
  if (t > 0.55) return '#f97316';
  if (t > 0.35) return '#eab308';
  if (t > 0.15) return '#06b6d4';
  return '#1e3a8a';
}

export function PredictPage() {
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  const loadPredictWorkspace = usePredictStore((s) => s.loadPredictWorkspace);
  const loading = usePredictStore((s) => s.loading);
  const errorMsg = usePredictStore((s) => s.errorMsg);
  const targetVariable = usePredictStore((s) => s.targetVariable);
  const setTargetVariable = usePredictStore((s) => s.setTargetVariable);
  const selectedModelType = usePredictStore((s) => s.selectedModelType);
  const setSelectedModelType = usePredictStore((s) => s.setSelectedModelType);
  const selectedValidation = usePredictStore((s) => s.selectedValidation);
  const setSelectedValidation = usePredictStore((s) => s.setSelectedValidation);
  const includeSensorFeatures = usePredictStore((s) => s.includeSensorFeatures);
  const setIncludeSensorFeatures = usePredictStore((s) => s.setIncludeSensorFeatures);
  const selectedModelId = usePredictStore((s) => s.selectedModelId);
  const setSelectedModelId = usePredictStore((s) => s.setSelectedModelId);
  const mapLayerMode = usePredictStore((s) => s.mapLayerMode);
  const setMapLayerMode = usePredictStore((s) => s.setMapLayerMode);

  const models = usePredictStore((s) => s.models);
  const predictionMap = usePredictStore((s) => s.predictionMap);
  const fusionComparison = usePredictStore((s) => s.fusionComparison);
  const experiments = usePredictStore((s) => s.experiments);
  const inspectedCell = usePredictStore((s) => s.inspectedCell);
  const setInspectedCell = usePredictStore((s) => s.setInspectedCell);
  const trainingInProgress = usePredictStore((s) => s.trainingInProgress);
  const trainingJobStatus = usePredictStore((s) => s.trainingJobStatus);
  const startTraining = usePredictStore((s) => s.startTraining);
  const runningExperiments = usePredictStore((s) => s.runningExperiments);
  const runExperiments = usePredictStore((s) => s.runExperiments);

  useEffect(() => {
    loadPredictWorkspace();
  }, [loadPredictWorkspace]);

  const activeModel = models.find((m) => m.model_id === selectedModelId) ?? models[0] ?? null;

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
              EARTHOS PREDICT
            </span>
            <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] text-amber-300">
              {predictionMap?.data_classification ?? 'EXPERIMENTAL ML'}
            </span>
          </div>
          <div className="font-mono text-[9px] tracking-[0.14em] text-slate-400">
            SPATIAL HEAT MODELLING & SATELLITE–SENSOR FUSION
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Target Variable Switcher (Strict Separation of LST vs Air Temp) */}
          <div className="flex rounded border border-sky-400/20 bg-[#040811] p-0.5 font-mono text-[10px]">
            <button
              onClick={() => setTargetVariable('lst_c')}
              className={`rounded px-2.5 py-1 ${
                targetVariable === 'lst_c'
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Target: LST (°C)
            </button>
            <button
              onClick={() => setTargetVariable('air_temp_c')}
              className={`rounded px-2.5 py-1 ${
                targetVariable === 'air_temp_c'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Target: Air Temp (°C)
            </button>
          </div>

          <select
            value={selectedModelId ?? ''}
            onChange={(e) => setSelectedModelId(e.target.value)}
            className="max-w-[230px] rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[10px] text-cyan-200"
          >
            {models
              .filter((m) => m.target_variable === targetVariable)
              .map((m) => (
                <option key={m.model_id} value={m.model_id}>
                  {m.model_type} ({m.validation_strategy})
                </option>
              ))}
          </select>

          <button
            onClick={() => setActiveSection('urbanverse')}
            className="flex items-center gap-1.5 rounded border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/25"
          >
            <Building2 className="h-3.5 w-3.5" />
            View in UrbanVerse 3D
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 font-mono text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT & CENTER: Prediction Map + Cell Inspector + Experiments */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Layer Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded border border-sky-400/20 bg-[#070d19] p-1 font-mono text-[10px]">
              <Layers className="mx-1 h-3.5 w-3.5 text-cyan-400" />
              {(
                [
                  ['prediction', 'Predicted Heat'],
                  ['uncertainty', 'Ensemble Spread'],
                  ['coverage', 'Data Coverage / Gaps'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setMapLayerMode(id)}
                  className={`rounded px-2.5 py-1 ${
                    mapLayerMode === id
                      ? 'bg-cyan-500/20 text-cyan-100'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {predictionMap && (
              <div className="font-mono text-[10px] text-slate-400">
                Mean: <span className="text-cyan-300">{predictionMap.mean_predicted} {predictionMap.unit}</span> •
                Spread: <span className="text-amber-300">±{predictionMap.mean_uncertainty_spread} °C</span> •
                Low-Coverage Cells: <span className="text-rose-300">{predictionMap.low_coverage_cell_count}</span>
              </div>
            )}
          </div>

          {/* Spatial Grid Map + Inspected Cell */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded border border-sky-400/20 bg-[#070d19]/90 p-3 lg:col-span-2">
              {loading && !predictionMap ? (
                <div className="flex h-72 items-center justify-center font-mono text-xs text-cyan-300">
                  RUNNING SPATIAL PREDICTION ENGINE...
                </div>
              ) : predictionMap ? (
                <div>
                  <div className="grid grid-cols-16 gap-1 rounded border border-sky-400/15 bg-[#03060c] p-2">
                    {predictionMap.cells.map((cell) => {
                      const isSel =
                        inspectedCell?.row === cell.row && inspectedCell?.col === cell.col;
                      return (
                        <button
                          key={`${cell.row}-${cell.col}`}
                          onClick={() => setInspectedCell(cell)}
                          onMouseEnter={() => setInspectedCell(cell)}
                          className={`aspect-square w-full rounded-[2px] transition-transform ${
                            isSel ? 'scale-110 ring-2 ring-white' : 'hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: getCellColor(
                              cell,
                              mapLayerMode,
                              targetVariable === 'air_temp_c'
                            ),
                          }}
                          title={`${cell.locality_id}: ${cell.predicted_value} ${cell.unit}`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
                    <span>Kolkata 16×16 Grid (EPSG:32645)</span>
                    <span>{predictionMap.disclaimer}</span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Cell Inspector */}
            <div className="space-y-3 rounded border border-sky-400/20 bg-[#070d19]/90 p-3">
              <div className="font-mono text-[10px] text-cyan-400 uppercase">
                Selected Cell Prediction
              </div>
              {inspectedCell ? (
                <div className="space-y-2">
                  <div className="text-sm font-semibold text-white uppercase">
                    {inspectedCell.locality_id.replace('-', ' ')}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {inspectedCell.lat.toFixed(4)}°N, {inspectedCell.lon.toFixed(4)}°E (Row{' '}
                    {inspectedCell.row}, Col {inspectedCell.col})
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                    <div className="rounded border border-sky-400/15 bg-[#040811] p-2">
                      <div className="text-[9px] text-slate-400">PREDICTED</div>
                      <div className="text-base font-semibold text-amber-300">
                        {inspectedCell.predicted_value} °C
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/15 bg-[#040811] p-2">
                      <div className="text-[9px] text-slate-400">RF SPREAD</div>
                      <div className="text-base font-semibold text-cyan-300">
                        ±{inspectedCell.uncertainty_spread} °C
                      </div>
                    </div>
                  </div>

                  <div className="rounded border border-sky-400/15 bg-[#040811] p-2 font-mono text-[10px]">
                    <div className="text-slate-400">SUPPORT STATUS</div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        inspectedCell.support_status === 'SUPPORTED_OBSERVATION'
                          ? 'text-emerald-300'
                          : inspectedCell.support_status === 'INTERPOLATED'
                            ? 'text-cyan-300'
                            : 'text-rose-300'
                      }`}
                    >
                      {inspectedCell.support_status}
                    </div>
                    <div className="mt-1 text-slate-400">
                      Coverage Score: {(inspectedCell.data_coverage_score * 100).toFixed(0)}%
                    </div>
                    <div className="mt-1 text-slate-400">
                      Nearest Sensor:{' '}
                      {inspectedCell.nearest_sensor_id
                        ? `${inspectedCell.nearest_sensor_id} (${inspectedCell.nearest_sensor_dist_km} km)`
                        : 'None'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400">Hover or click a grid cell to inspect.</div>
              )}
            </div>
          </div>

          {/* Research Experiments Runner (E1-E4) */}
          <section className="rounded border border-sky-400/20 bg-[#070d19]/90 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-cyan-300 uppercase">
                <FlaskConical className="h-4 w-4" />
                Research Experiments (E1–E4)
              </div>
              <button
                onClick={runExperiments}
                disabled={runningExperiments}
                className="flex items-center gap-1.5 rounded border border-cyan-400/45 bg-cyan-500/15 px-3 py-1 font-mono text-[10px] text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Play className="h-3 w-3" />
                {runningExperiments ? 'Running Experiments...' : 'Run E1–E4 Suite'}
              </button>
            </div>

            {experiments.length === 0 ? (
              <div className="font-mono text-[11px] text-slate-400">
                Click &ldquo;Run E1–E4 Suite&rdquo; to execute Sensor Fusion, Urban Morphology
                Ablation, Spatial Generalisation, and Seasonal Generalisation experiments.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {experiments.map((exp) => (
                  <div
                    key={exp.experiment_id}
                    className="rounded border border-sky-400/15 bg-[#040811] p-3"
                  >
                    <div className="font-mono text-[11px] font-semibold text-white">
                      {exp.title}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{exp.hypothesis}</p>
                    <div className="mt-2 font-mono text-[11px] text-cyan-300">
                      {exp.result_summary}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT PANEL: Performance, Fusion, Feature Importance & Training */}
        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/92 p-3 lg:w-88">
          {/* Model Performance */}
          {activeModel && (
            <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-cyan-400 uppercase">
                <span className="flex items-center gap-1.5">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Validation Metrics
                </span>
                <span className="text-amber-300">{activeModel.status}</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono">
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">MAE</div>
                  <div className="text-xs font-semibold text-white">{activeModel.metrics.mae}</div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">RMSE</div>
                  <div className="text-xs font-semibold text-white">{activeModel.metrics.rmse}</div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-1.5">
                  <div className="text-[9px] text-slate-400">R²</div>
                  <div className="text-xs font-semibold text-cyan-300">{activeModel.metrics.r2}</div>
                </div>
              </div>
              <div className="mt-2 font-mono text-[10px] text-slate-400">
                Train: {activeModel.metrics.train_samples} • Test: {activeModel.metrics.test_samples}
              </div>
              <div className="mt-0.5 font-mono text-[9px] text-slate-400">
                {activeModel.metrics.validation_method}
              </div>
            </section>
          )}

          {/* Satellite vs Sensor Fusion */}
          {fusionComparison && (
            <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-300 uppercase">
                <Activity className="h-3.5 w-3.5" />
                Satellite vs Sensor Fusion
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="text-[9px] text-slate-400">SATELLITE-ONLY MAE</div>
                  <div className="text-xs font-semibold text-white">
                    {fusionComparison.satellite_only_metrics.mae} °C
                  </div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="text-[9px] text-slate-400">SAT + SENSOR MAE</div>
                  <div className="text-xs font-semibold text-emerald-300">
                    {fusionComparison.satellite_plus_sensor_metrics
                      ? `${fusionComparison.satellite_plus_sensor_metrics.mae} °C`
                      : 'Pending'}
                  </div>
                </div>
              </div>
              <div className="mt-2 font-mono text-[10px] text-slate-400">
                Physical Sensors: {fusionComparison.physical_sensors_connected} • Valid Readings:{' '}
                {fusionComparison.valid_sensor_observations}
              </div>
              {fusionComparison.physical_sensors_connected === 0 && (
                <div className="mt-1.5 flex items-start gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 p-1.5 font-mono text-[9px] text-amber-200">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  No physical ESP32 nodes connected; fusion uses demo/simulated sensor rows.
                </div>
              )}
            </section>
          )}

          {/* Feature Importance */}
          {activeModel && activeModel.feature_importances.length > 0 && (
            <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
              <div className="font-mono text-[10px] text-slate-300 uppercase">
                Feature Importance (Model-Intrinsic)
              </div>
              <div className="mt-2 space-y-1.5">
                {activeModel.feature_importances.slice(0, 6).map((fi) => (
                  <div key={fi.feature} className="font-mono text-[10px]">
                    <div className="flex justify-between text-slate-300">
                      <span>{fi.feature}</span>
                      <span className="text-cyan-300">{(fi.importance * 100).toFixed(1)}%</span>
                    </div>
                    <div className="mt-0.5 h-1 w-full rounded bg-slate-800">
                      <div
                        className="h-1 rounded bg-cyan-400"
                        style={{ width: `${Math.min(100, fi.importance * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 font-mono text-[9px] text-slate-500">
                Not SHAP values; importance does not imply causal effect.
              </div>
            </section>
          )}

          {/* Training Controls */}
          <section className="rounded border border-cyan-500/25 bg-[#040811]/90 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-cyan-300 uppercase">
              <ShieldAlert className="h-3.5 w-3.5" />
              Train New Model
            </div>
            <div className="mt-2 space-y-2">
              <select
                value={selectedModelType}
                onChange={(e) => setSelectedModelType(e.target.value as ModelAlgorithm)}
                className="w-full rounded border border-sky-400/20 bg-[#070d19] px-2 py-1.5 font-mono text-[11px] text-white"
              >
                <option value="random_forest">Random Forest Regressor</option>
                <option value="gradient_boosting">Gradient Boosting Regressor</option>
                <option value="ridge_regression">Ridge Regression Baseline</option>
                <option value="mean_baseline">Mean Predictor Baseline</option>
              </select>

              <select
                value={selectedValidation}
                onChange={(e) => setSelectedValidation(e.target.value as ValidationMethod)}
                className="w-full rounded border border-sky-400/20 bg-[#070d19] px-2 py-1.5 font-mono text-[11px] text-white"
              >
                <option value="spatial_block">Spatial Block Holdout (4×4)</option>
                <option value="leave_one_neighbourhood_out">Leave-Neighbourhood-Out</option>
                <option value="temporal_split">Temporal Split (Past → Future)</option>
              </select>

              <label className="flex items-center gap-2 font-mono text-[10px] text-slate-300">
                <input
                  type="checkbox"
                  checked={includeSensorFeatures}
                  onChange={(e) => setIncludeSensorFeatures(e.target.checked)}
                  className="accent-cyan-400"
                />
                Include SensorGrid Features
              </label>

              <button
                onClick={startTraining}
                disabled={trainingInProgress}
                className="w-full rounded border border-cyan-400/50 bg-cyan-500/20 py-2 font-mono text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                {trainingInProgress
                  ? `Training (${trainingJobStatus ?? 'running'})...`
                  : 'Train & Register Model'}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
