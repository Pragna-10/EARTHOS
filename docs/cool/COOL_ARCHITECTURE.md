# EARTHOS COOL — Architecture

Modular Python package `backend/app/climate_simulation/`:
- `intervention_models.py`: Intervention catalog, Pydantic configs, and spatial conflict detection.
- `urban_morphology.py`: Immutable baseline morphology & Poisson canopy overlap adjustment.
- `vegetation_models.py`: Time-dependent tree growth/survival curves (`year_1` to `mature`) and green connectivity.
- `surface_energy.py`: Building/surface shortwave energy balance, green roof stormwater, and permeable surface indicators.
- `cost_models.py`: Editable INR (₹) installation, maintenance, and lifecycle cost model.
- `uncertainty.py`: Monte Carlo perturbation engine (`n=120`).
- `scenario_engine.py`: Couples interventions to persisted `EARTHOS PREDICT` Random Forest models without retraining.
- `validation.py`: Research experiments C1–C5.
