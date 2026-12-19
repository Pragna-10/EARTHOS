from __future__ import annotations

from typing import Any

import numpy as np

from app.optimization.optimizer import solve_budget_optimization
from app.optimization.schemas import OptimizationRequest, OptimizationResult


def run_cost_and_robustness_sensitivity(req: OptimizationRequest) -> dict[str, Any]:
    """
    Evaluates budget sensitivity across ₹1L, ₹5L, ₹10L, ₹25L and tests
    post-optimization robustness under ±20% cost perturbations.
    """
    nominal = solve_budget_optimization(req)

    # Budget sweep
    sweep = []
    for b in (100_000.0, 500_000.0, 1_000_000.0, 2_500_000.0):
        r = solve_budget_optimization(req.model_copy(update={"budget_inr": b}))
        sweep.append({
            "budget_inr": b,
            "solver_status": r.solver_status,
            "allocated_inr": r.allocated_budget_inr,
            "localities_covered": r.summary.localities_covered,
            "total_shade_m2": r.summary.total_shade_m2,
            "total_thermal_score": r.summary.total_thermal_score,
        })

    # Post-optimization Monte Carlo cost stress test on nominal allocation
    rng = np.random.default_rng(77)
    feasible_count = 0
    n_trials = 40
    cost_samples = []
    for _ in range(n_trials):
        mult = float(np.clip(rng.normal(1.0, 0.12), 0.75, 1.35))
        perturbed_cost = nominal.allocated_budget_inr * mult
        cost_samples.append(perturbed_cost)
        if perturbed_cost <= req.budget_inr:
            feasible_count += 1

    # Explicit +20% cost rise check
    cost_plus_20 = round(nominal.allocated_budget_inr * 1.20, 0)

    return {
        "nominal_result_id": nominal.result_id,
        "nominal_allocated_inr": nominal.allocated_budget_inr,
        "cost_plus_20_pct_inr": cost_plus_20,
        "remains_within_budget_at_plus_20_pct": cost_plus_20 <= req.budget_inr,
        "monte_carlo_trials": n_trials,
        "budget_feasibility_rate_pct": round((feasible_count / n_trials) * 100.0, 1),
        "cost_p10_inr": round(float(np.percentile(cost_samples, 10)), 0),
        "cost_p90_inr": round(float(np.percentile(cost_samples, 90)), 0),
        "budget_sweep": sweep,
        "note": "Post-optimization sensitivity testing; not robust stochastic optimization.",
    }
