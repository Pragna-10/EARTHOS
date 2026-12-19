# EARTHOS PREDICT — Validation Strategy

EARTHOS PREDICT avoids random-only train/test splitting to prevent spatial autocorrelation leakage:
1. **`spatial_block`**: Holds out non-overlapping 4×4 geographic blocks (`B_2_2`, `B_2_3`, `B_3_2`, `B_3_3`, `B_0_3`).
2. **`leave_one_neighbourhood_out`**: Holds out unseen Kolkata localities (`howrah`, `new-town`, `garia`).
3. **`temporal_split`**: Trains on earlier windows (`0..2`) and evaluates on the latest window (`3`).

Reported metrics: `MAE`, `RMSE`, `R²`, `train_samples`, `test_samples`.
