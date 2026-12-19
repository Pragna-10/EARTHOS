# EARTHOS EXPLAIN — Architecture, Methods & API

- **Global Attribution**: `sklearn.inspection.permutation_importance` + intrinsic model importance.
- **Local Attribution**: Exact Random Forest Tree-Path Decomposition (Saabas method) relative to Kolkata background mean (with perturbation fallback for linear models). Clearly labeled as predictive association, not causal proof.
- **Counterfactuals**: Constrained to physically plausible bounds (`tree_cover_pct <= 75%`, `impervious_pct >= 10%`, `ndvi <= 0.80`).
- **Uncertainty Decomposition**: Reports Measurement, Satellite, Feature, Model (RF spread), Spatial Extrapolation, and Intervention/Cost components separately rather than summing correlated variances.
- **API**: `POST /api/explain/prediction`, `GET /api/explain/models/{id}/global`, `GET /api/explain/location/{id}`, `POST /api/explain/counterfactual`, `POST /api/explain/sensitivity`, `GET /api/explain/uncertainty/{id}`, `GET /api/explain/optimization/{id}`, `GET /api/explain/history`.
