# Weather for Gliwice

Hourly weather at 50.292 N, 18.663 E, Gliwice. Its day-ahead forecast, in UTC, from 1 January 2017 to 30 November 2026. The forecast up to a point include synthetic forecasts, reproducing forecast error on historic data.

| File | Content |
|---|---|
| `weather.csv` | the weather |
| `weather_day_ahead.csv` | what was forecast for each hour one day earlier |

Both come from ECMWF models through [Open-Meteo](https://open-meteo.com/). The weather is the IFS model on a 9 km grid. It is the best estimate of the model for each hour, not a measurement.

## Columns

`time` is the start of the hour. Some values are read at that moment and some are the mean of the hour that follows.

| Column | Unit | The value is |
|---|---|---|
| `temperature` | $^\circ C$, 2 m above the ground | instant, at `time` |
| `cloud_cover` | % | instant, at `time` |
| `wind_speed` | m/s, 10 m above the ground | instant, at `time` |
| `shortwave_radiation` | $W/m^2$ | mean of the hour, all the light on a horizontal surface |
| `direct_radiation` | $W/m^2$ | mean of the hour, straight from the sun, on a horizontal surface |
| `diffuse_radiation` | $W/m^2$ | mean of the hour, scattered by the sky |
| `synthetic` | 0 or 1, only in `weather_day_ahead.csv` | 1 where the forecast is made up |

## Which forecasts are synthetic

Recording of precisely day-ahead forecasts with radiation begin in march 2024.

| Period | `synthetic` | Source |
|---|---|---|
| 1 January 2017 - 6 March 2024 | 1 | the weather plus the errors of real forecasts |
| 7 March 2024 - 30 November 2026 | 0 | ECMWF IFS on a $0.25^\circ$ grid, predicted 24 hours earlier |

A synthetic day takes the whole error of one real day. The real day comes from the same season and had a similar amount of sun. Errors of temperature, clouds, wind and radiation stay together, and they last as many hours as in real forecasts.

Each year from 2024 to 2026 was tested with errors from the other two years.

| Error of the forecast | Real | Synthetic |
|---|---|---|
| Temperature, RMSE | 0.93 $^\circ C$ | 0.93 $^\circ C$ |
| Shortwave radiation while the sun is up, RMSE | 62 $W/m^2$ | 59 $W/m^2$ |
| Shortwave radiation of a whole day, RMSE | 0.38 $kWh/m^2$ | 0.37 $kWh/m^2$ |
| Cloud cover, RMSE | 33 points | 26 points |

The full test is in [`analysis/weather_day_ahead`](../../../../analysis/weather_day_ahead/weather_day_ahead.ipynb). The recipe is in [`reproduce/weather_pipeline_openmeteo`](../../../../reproduce/weather_pipeline_openmeteo/weather_pipeline_openmeteo.ipynb).

## Limits

- The errors come from forecasts of 2024-2026. Forecasts of earlier years were probably a little worse, and this cannot be checked.
- The synthetic errors of cloud cover are too small by about a fifth.
- The errors of two neighbouring synthetic days are drawn separately.
- Wind falls by about 17 % against ERA5 in November 2024 and stays there. Do not compare wind before and after that date.

The sources and the method are cited in [`SOURCES.md`](../../../../SOURCES.md).
