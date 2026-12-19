# EARTHOS PREDICT — API Reference

- `POST /api/prediction/train` — Queues background training job (409 if already running).
- `GET /api/prediction/status/{job_id}` — Polls job state (`queued`, `running`, `completed`, `failed`).
- `POST /api/prediction/run` — Generates spatial prediction grid with uncertainty & coverage.
- `GET /api/prediction/models` — Lists registered `joblib` models.
- `GET /api/prediction/map` — Returns latest prediction grid for `lst_c` or `air_temp_c`.
- `GET /api/prediction/uncertainty` — Returns RF spread & low-coverage cell counts.
- `GET /api/prediction/compare` — Evaluates Satellite-Only vs Satellite+Sensor fusion on identical splits.
- `POST /api/prediction/experiments/run` — Executes Experiments E1–E4.
