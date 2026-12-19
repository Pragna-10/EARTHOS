from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.inspection import permutation_importance

from app.explainability.schemas import LocalExplanationResponse, LocalFeatureContribution
from models.predict import TrainRequest
from services.predict_engine import (
    get_registered_model,
    list_registered_models,
    split_geospatial_dataframe,
    train_and_register_model,
)
from services.predict_features import build_kolkata_feature_dataframe

HISTORY_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "explain_history.json"


def _record_history(entry: dict[str, Any]) -> None:
    HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    items: list[dict[str, Any]] = []
    if HISTORY_FILE.exists():
        with HISTORY_FILE.open("r", encoding="utf-8") as f:
            items = json.load(f)
    items.insert(0, entry)
    with HISTORY_FILE.open("w", encoding="utf-8") as f:
        json.dump(items[:40], f, indent=2)


def get_explanation_history() -> list[dict[str, Any]]:
    if not HISTORY_FILE.exists():
        return []
    with HISTORY_FILE.open("r", encoding="utf-8") as f:
        return json.load(f)


def _load_model_bundle(target: str, model_id: Optional[str] = None) -> tuple[Any, dict[str, Any]]:
    entry = get_registered_model(model_id) if model_id else None
    if entry is None:
        models = [m for m in list_registered_models() if m.target_variable == target]
        entry = models[0] if models else train_and_register_model(TrainRequest(target_variable=target))  # type: ignore[arg-type]
    bundle = joblib.load(entry.model_file_path)
    return entry, bundle


def explain_global_model(model_id: str) -> dict[str, Any]:
    entry = get_registered_model(model_id)
    if not entry:
        raise KeyError(model_id)
    bundle = joblib.load(entry.model_file_path)
    pipe = bundle["pipeline"]
    features: list[str] = bundle["features"]

    df, _ = build_kolkata_feature_dataframe()
    _, test_df, _ = split_geospatial_dataframe(df, entry.validation_strategy)
    X_test = test_df[features]
    y_test = test_df[entry.target_variable]

    perm = permutation_importance(pipe, X_test, y_test, n_repeats=5, random_state=42, n_jobs=-1)
    perm_items = [
        {
            "feature": f,
            "permutation_importance_mean": round(float(m), 4),
            "permutation_importance_std": round(float(s), 4),
        }
        for f, m, s in sorted(
            zip(features, perm.importances_mean, perm.importances_std),
            key=lambda x: x[1],
            reverse=True,
        )
    ]

    return {
        "model_id": entry.model_id,
        "model_type": entry.model_type,
        "target_variable": entry.target_variable,
        "dataset_version": entry.dataset_version,
        "validation_strategy": entry.validation_strategy,
        "intrinsic_importances": [i.model_dump() for i in entry.feature_importances],
        "permutation_importances": perm_items,
        "causal_warning": "Feature importance & permutation scores measure predictive association, not causal effect.",
    }


def explain_local_prediction(
    locality_id: str,
    target_variable: str = "lst_c",
    model_id: Optional[str] = None,
) -> LocalExplanationResponse:
    entry, bundle = _load_model_bundle(target_variable, model_id)
    pipe = bundle["pipeline"]
    features: list[str] = bundle["features"]

    df, _ = build_kolkata_feature_dataframe()
    latest = df[df["window_idx"] == df["window_idx"].max()].copy()
    loc_df = latest[latest["locality_id"] == locality_id]
    if loc_df.empty:
        loc_df = latest.iloc[[0]]

    X_bg = pipe.named_steps["imputer"].transform(latest[features])
    X_loc = pipe.named_steps["imputer"].transform(loc_df[features].mean().to_frame().T)
    pred = float(pipe.named_steps["model"].predict(X_loc)[0])
    bg_mean = float(np.mean(pipe.named_steps["model"].predict(X_bg)))

    est = pipe.named_steps["model"]
    contribs = np.zeros(len(features), dtype=float)

    if isinstance(est, RandomForestRegressor):
        # Exact tree-path decomposition across estimators (Saabas method)
        for tree in est.estimators_:
            tr = tree.tree_
            node_indicator = tree.decision_path(X_loc)
            node_ids = node_indicator.indices
            for k in range(len(node_ids) - 1):
                curr_n = node_ids[k]
                next_n = node_ids[k + 1]
                feat_idx = tr.feature[curr_n]
                if feat_idx >= 0:
                    contribs[feat_idx] += float(tr.value[next_n][0][0] - tr.value[curr_n][0][0])
        contribs /= len(est.estimators_)
        method = "Exact Random Forest Tree-Path Decomposition (Saabas)"
    else:
        # Perturbation attribution relative to background mean
        for j in range(len(features)):
            X_pert = X_loc.copy()
            X_pert[0, j] = float(np.mean(X_bg[:, j]))
            contribs[j] = pred - float(est.predict(X_pert)[0])
        method = "Background-Mean Feature Perturbation"

    items: list[LocalFeatureContribution] = []
    for idx, f_name in enumerate(features):
        c_val = round(float(contribs[idx]), 4)
        items.append(
            LocalFeatureContribution(
                feature=f_name,
                actual_value=round(float(X_loc[0, idx]), 3),
                contribution=c_val,
                direction="increases_heat" if c_val > 0.01 else "decreases_heat" if c_val < -0.01 else "neutral",
            )
        )
    items.sort(key=lambda x: abs(x.contribution), reverse=True)

    exp_id = f"exp-{uuid.uuid4().hex[:8]}"
    resp = LocalExplanationResponse(
        explanation_id=exp_id,
        locality_id=locality_id,
        model_id=entry.model_id,
        target_variable=target_variable,
        method=method,
        baseline_expectation=round(bg_mean, 3),
        model_prediction=round(pred, 3),
        contributions=items[:10],
        note="Local feature attributions explain model behavior relative to Kolkata background mean; not causal proof.",
    )
    _record_history({
        "explanation_id": exp_id,
        "type": "local_prediction",
        "locality_id": locality_id,
        "model_id": entry.model_id,
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    return resp
