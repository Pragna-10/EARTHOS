# EARTHOS AUTONOMY — Agent Workflow

1. **Request received** & sanitized (`safety_guard.sanitize_untrusted_text`).
2. **Investigation planned** (`agent_planner.build_investigation_plan`).
3. **Data retrieval** (`investigate_heat_hotspots`, `inspect_sensor_network`).
4. **Spatial analysis** (`rank_climate_hotspots`, `analyse_neighbourhood`).
5. **Model evaluation** (`predict_neighbourhood_heat`).
6. **Intervention simulation & cost analysis** (`simulate_climate_intervention`, `estimate_intervention_cost`, `compare_adaptation_scenarios`).
7. **Research gaps, evidence & approval** (`identify_research_gaps`, `retrieve_climate_evidence`, pending `ApprovalRequest`).
8. **Report completed** (saved to `backend/models_registry/agent_reports/`).
