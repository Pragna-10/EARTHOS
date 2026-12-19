# EARTHOS PREDICT — Data Dictionary

| Field | Unit | Physical Meaning | Source |
| --- | --- | --- | --- |
| `lst_c` | °C | Land Surface Temperature (skin temp) | Sample-calibrated Landsat proxy |
| `air_temp_c` | °C | Near-surface air temperature | Modelled / SensorGrid baseline |
| `ndvi` | index (-1..1) | Normalized Difference Vegetation Index | Sentinel-2 proxy |
| `building_density` | 0..1 | Locality building density index | UrbanVerse morphology |
| `impervious_pct` | % | Impervious surface fraction | UrbanVerse morphology |
| `water_proximity_factor` | 0..1 | Exponential proximity to Hooghly River | Geometry |
| `sensor_air_temp_c` | °C | Ground BME280 calibrated air temp | SensorGrid DB (NaN if absent) |
