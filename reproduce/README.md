# Reproduction

| Folder | What it makes |
|---|---|
| [`weather_pipeline_openmeteo`](weather_pipeline_openmeteo) | weather and its day-ahead forecast, tested in [`analysis/weather_day_ahead`](../analysis/weather_day_ahead/weather_day_ahead.ipynb) |
| [`pv_pipeline_CAMS`](pv_pipeline_CAMS/pv_pipeline_CAMS.ipynb) | CAMS2PV, the PV of 1 kWp, compared with PVGIS 5.3 and 6 in [`analysis/PVGIS_from_CAMS`](../analysis/PVGIS_from_CAMS/PVGIS_from_CAMS.ipynb) |
| [`pv_PVGIS`](pv_PVGIS) | series from PVGIS 5.3, compared with version 6 in [`analysis/PVGIS_6`](../analysis/PVGIS_6/PVGIS_6.ipynb) |
| [`holidays`](holidays/main.py) | Polish public holidays, from [Nager.Date](https://date.nager.at) |
| [`eur-pln_ecb`](eur-pln_ecb/eur_pln_ecb.ipynb) | EUR to PLN rate of the European Central Bank |
| [`day-ahead_energy-charts`](day-ahead_energy-charts/day_ahead_prices.ipynb) | day-ahead electricity prices for Poland |
| [`scripts`](scripts/main.py) | joins weather, PV, prices and calendar into the two main tables |
| [`forecasters`](forecasters) | PV forecasts by rTPNN, LSTM, random forest and day offset |

## Environment

One environment in the main folder of the dataset runs every notebook. Create it there with `uv sync` and use it in the Jupyter environment of your choice. The forecasters need their own, because they use PyTorch.

## Order

To extend the dataset, move `END` in [`common/period.py`](../common/period.py) first. The weather has its own `END` in [`common/weather.py`](../common/weather.py), which has to be later.

1. Run the PV pipeline and copy its result to `data/gliwice/*/household_pv`, only if PV should change.
2. Run the weather pipeline.
3. Run the notebooks with the exchange rate and the day-ahead prices, and `holidays/main.py`.
4. Run `scripts/main.py`.

   ```bash
   ../.venv/bin/python scripts/main.py
   ```
5. Run the [forecasters](forecasters/README.md).
