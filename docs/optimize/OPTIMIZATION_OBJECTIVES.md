# EARTHOS OPTIMIZE — Objective Functions

1. `thermal_adaptation`: Maximizes normalized thermal adaptation score.
2. `environmental_cobenefits`: Maximizes shade area and stormwater retention.
3. `equity_aware`: Weights thermal benefit by locality vegetation-deficit & heat-excess multiplier.
4. `balanced`: Transparent weighted combination of thermal, co-benefit, and equity terms.
5. `minimum_cost`: Minimizes capital cost subject to `total_shade_m2 >= target_shade_m2`.
