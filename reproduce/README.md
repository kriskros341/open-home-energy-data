# Reproduction

| Folder | What it makes |
|---|---|
| [`weather_pipeline_openmeteo`](weather_pipeline_openmeteo) | weather and its day-ahead forecast, tested in [`analysis/weather_day_ahead`](../analysis/weather_day_ahead/weather_day_ahead.ipynb) |
| [`pv_pipeline_CAMS`](pv_pipeline_CAMS/pv_pipeline_CAMS.ipynb) | PV of 1 kWp, compared in [`analysis/PVGIS_from_CAMS`](../analysis/PVGIS_from_CAMS/PVGIS_from_CAMS.ipynb) and [`analysis/PVGIS_6`](../analysis/PVGIS_6/PVGIS_6.ipynb) |
| [`pv_PVGIS`](pv_PVGIS) | reference series from PVGIS |
| [`base-load_refit`](base-load_refit/main.py) | base load of six households |
| [`holidays`](holidays/main.py) | Polish public holidays |
| [`eur-pln_nbp`](eur-pln_nbp/nbp_download.py) | EUR to PLN rate |
| [`RCE_entso-e`](RCE_entso-e/entsoe_download.ipynb) | download of day-ahead prices, which may not be shared here |
| [`RCE-alternate_PSE`](RCE-alternate_PSE/download.py) | download of the same prices from PSE |
| [`scripts`](scripts/main.py) | joins weather, PV and calendar into the two main tables |

## Order

1. Run the PV pipeline and copy its result to `data/*/household_pv`, only if PV should change.
2. Run the weather pipeline.
3. Run `scripts/main.py` with the environment of the weather pipeline.

   ```bash
   weather_pipeline_openmeteo/.venv/bin/python scripts/main.py
   ```

The base loads do not depend on the other parts.
