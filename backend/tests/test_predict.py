from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402
from models.predict import PredictionRunRequest, TrainRequest  # noqa: E402
from services.predict_engine import (  # noqa: E402
    compare_satellite_vs_sensor,
    generate_prediction_map,
    split_geospatial_dataframe,
    train_and_register_model,
)
from services.predict_features import build_kolkata_feature_dataframe  # noqa: E402


def test_feature_generation_and_target_separation():
    df, meta = build_kolkata_feature_dataframe()
    assert len(df) == 1024
    assert "lst_c" in df.columns and "air_temp_c" in df.columns
    # Celsius sanity check (never Kelvin ~300)
    assert df["lst_c"].mean() < 60.0
    assert df["air_temp_c"].mean() < 55.0
    # LST and air temp must remain distinct targets
    assert not df["lst_c"].equals(df["air_temp_c"])
    assert meta["crs"].startswith("EPSG:32645")


def test_spatial_and_temporal_splits_non_overlapping():
    df, _ = build_kolkata_feature_dataframe()

    tr_sp, te_sp, _ = split_geospatial_dataframe(df, "spatial_block")
    assert set(tr_sp["spatial_block"]).isdisjoint(set(te_sp["spatial_block"]))

    tr_nb, te_nb, _ = split_geospatial_dataframe(df, "leave_one_neighbourhood_out")
    assert set(tr_nb["locality_id"]).isdisjoint(set(te_nb["locality_id"]))

    tr_tm, te_tm, _ = split_geospatial_dataframe(df, "temporal_split")
    assert tr_tm["window_idx"].max() < te_tm["window_idx"].min()


def test_model_training_persistence_and_prediction_uncertainty():
    entry = train_and_register_model(
        TrainRequest(
            target_variable="lst_c",
            model_type="random_forest",
            validation_method="spatial_block",
            include_sensor_features=False,
        )
    )
    assert Path(entry.model_file_path).exists()
    assert entry.metrics.train_samples > 0 and entry.metrics.test_samples > 0

    pred_map = generate_prediction_map(
        PredictionRunRequest(target_variable="lst_c", model_id=entry.model_id)
    )
    assert len(pred_map.cells) == 256
    assert pred_map.mean_uncertainty_spread >= 0.0
    assert all(c.unit == "°C (LST)" for c in pred_map.cells)


def test_satellite_vs_sensor_fusion_comparison():
    res = compare_satellite_vs_sensor(target="air_temp_c", validation_method="spatial_block")
    assert res.satellite_only_metrics.mae >= 0.0
    assert res.satellite_only_metrics.train_samples > 0


def test_predict_api_endpoints():
    with TestClient(app) as client:
        r_map = client.get("/api/prediction/map?target_variable=lst_c")
        assert r_map.status_code == 200
        assert len(r_map.json()["cells"]) == 256

        r_models = client.get("/api/prediction/models")
        assert r_models.status_code == 200
        assert len(r_models.json()) >= 1

        r_cmp = client.get("/api/prediction/compare?target_variable=air_temp_c")
        assert r_cmp.status_code == 200

        r_unc = client.get("/api/prediction/uncertainty?target_variable=lst_c")
        assert r_unc.status_code == 200
        assert "cells" in r_unc.json()
