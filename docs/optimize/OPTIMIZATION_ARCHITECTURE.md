# EARTHOS OPTIMIZE — Architecture

Package `backend/app/optimization/`:
- `schemas.py`: Request/result contracts.
- `intervention_candidates.py`: Generates candidates from Kolkata morphology and COOL INR cost assumptions.
- `constraints.py`: Active constraint definitions.
- `optimizer.py`: Google OR-Tools SCIP/CBC Mixed-Integer Programming solver.
- `baseline_strategies.py`: Equal allocation, Highest hotspot first, Lowest cost first.
- `sensitivity_analysis.py`: Budget sweep (₹1L–₹25L) and Monte Carlo cost stress testing.
- `results.py`: Persistence, GeoJSON export, COOL scenario approval, and O1–O7 experiments.
