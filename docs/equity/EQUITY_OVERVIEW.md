# EARTHOS EQUITY — Climate Justice & Data Governance

Evaluates neighbourhood heat exposure, straight-line green-space accessibility (`ACCESS_UNVERIFIED_STRAIGHT_LINE`), Gini/P90-P10 inequality metrics, configurable Equity Index, and Equity-Aware vs Unconstrained OR-Tools investment trade-offs.
- **Privacy Safeguard**: Uses aggregated locality proxies only; ward-level demographic census is explicitly marked `DEMOGRAPHIC_WARD_CENSUS_NOT_INGESTED` with zero person-level profiling.
- **API**: `GET /api/equity/exposure`, `/vulnerability`, `/green-access`, `/indicators`, `/inequality`, `/data-quality`, `POST /api/equity/index/calculate`, `/compare-neighbourhoods`, `/investment-analysis`.
