# EARTHOS RESEARCH LAB — Reproducibility & Benchmarking

Provides persistent research projects, dataset registry with lineage tracking, model benchmarking (`mean_baseline`, `ridge_regression`, `random_forest`, `gradient_boosting`), feature-group ablation studies, R1–R10 experiment templates, and exact seed-42 experiment reproduction.
- **API**: `POST/GET /api/research/projects`, `POST/GET /api/research/datasets`, `GET /api/research/datasets/{id}/lineage`, `POST/GET /api/research/experiments`, `POST /api/research/experiments/{id}/reproduce`, `POST /api/research/benchmark`, `POST /api/research/ablation`.
