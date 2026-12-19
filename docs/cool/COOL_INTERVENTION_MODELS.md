# EARTHOS COOL — Intervention Models

1. **Urban Tree Planting**: Accounts for survival rate, species crown factor, Poisson canopy overlap (`A_eligible * (1 - exp(-sum_A / A_eligible))`), and growth horizon (`year_1=14%`, `year_3=36%`, `year_5=58%`, `year_10=85%`, `mature=100%`).
2. **Cool Roofs**: Increases rooftop albedo (`baseline_albedo` → `target_albedo`); clamped against Green Roofs to prevent rooftop double-counting.
3. **Green Roofs**: Estimates stormwater retention (25 mm design storm) and evapotranspiration factor.
4. **Shaded Pedestrian Corridors**: Computes corridor shade area without inventing pedestrian counts.
5. **Green Corridors**: Computes vegetated corridor area and landscape connectivity gain.
6. **Permeable & Cool Surfaces**: Computes material-scale albedo gain and stormwater infiltration.
