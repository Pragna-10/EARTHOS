# EARTHOS OPTIMIZE — Mathematical Formulation

Mixed-Integer Linear Program (MILP) solved via Google OR-Tools `pywraplp` (SCIP/CBC):
- **Decision Variables**:
  - `q[c] >= 0`: continuous quantity of candidate `c`
  - `y[c] in {0, 1}`: binary selection indicator
- **Semi-Continuous Link**: `min_step[c] * y[c] <= q[c] <= max_quantity[c] * y[c]`
- **Budget**: `sum(unit_cost[c] * q[c]) <= budget_inr`
- **Spatial Caps**: `q_cool[loc] + q_green[loc] <= eligible_roof_m2[loc]` and `45*q_tree[loc] + q_shaded[loc] + q_perm[loc] <= eligible_open_m2[loc]`.
