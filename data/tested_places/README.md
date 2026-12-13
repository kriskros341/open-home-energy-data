# Tested places

How well two methods of this dataset work away from Gliwice, in 42 places of 18 European countries. One row of `places.csv` is one place. The places form a regular grid, every 4 degrees of latitude and 5 degrees of longitude, and Gliwice is added for reference. Stockholm, Gotland, Brittany, Salento and Groningen fill gaps of the grid on the coasts.

The PV columns are not filled yet. The comparison is still running.

| Column | Unit | Description |
|---|---|---|
| `place` | | latitude and longitude of the point, or the name of an added place |
| `country` | | two-letter code |
| `latitude`, `longitude` | $^\circ$ | |
| `elevation` | m | height above sea level |

## CAMS2PV against PVGIS 6

Hours of 2024 and 2025, 1 kWp, tilt $35^\circ$, south. The columns are empty where PVGIS 6 has no data.

| Column | Unit | Description |
|---|---|---|
| `pv_missing_share` | 0-1 | hours missing in one of the sources |
| `pv_energy_difference` | % | energy of CAMS2PV relative to PVGIS 6 |
| `pv_largest_year_difference` | % | the same for the worse of the two years, without the sign |
| `pv_day_nmae` | % | mean absolute difference of a day, relative to the mean day of PVGIS 6 |
| `pv_day_correlation` | | correlation of days |

## Synthetic day-ahead weather against the real one

RMSE of the forecast, from 7 March 2024 to 29 November 2026. `real_` is the published forecast and `synthetic_` is ours, the mean of 10 random draws. The synthetic forecast of a year uses errors only from the other years.

| Column | Unit | Description |
|---|---|---|
| `real_temperature`, `synthetic_temperature` | $^\circ C$ | temperature |
| `real_cloud_cover`, `synthetic_cloud_cover` | points | cloud cover, 0-100 |
| `real_shortwave`, `synthetic_shortwave` | $W/m^2$ | shortwave radiation, single hours while the sun is up |
| `real_shortwave_day`, `synthetic_shortwave_day` | $kWh/m^2$ | shortwave radiation, whole day |
| `forecast_missing_share` | 0-1 | hours without a real forecast |

The table is made by [`analysis/grid_of_places`](../../analysis/grid_of_places/main.py).
