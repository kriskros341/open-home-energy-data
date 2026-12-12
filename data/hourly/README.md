# Hourly data

2 January 2020 to 31 December 2024 in 60-minute slots. `time` is the start of the slot, in UTC.

| File | Content |
|---|---|
| `hourly_data.csv` | PV, weather and calendar for each hour |
| [`weather`](weather) | weather and its day-ahead forecast for 2017-2026 |
| [`households_base_load`](households_base_load) | base load of six households |
| `household_pv/pv_cams_GROUND_q15.csv` | PV generation of 1 kWp in 15-minute slots, mean power `pv_kw` and energy `pv_kwh` |
| `household_pv/pv_1day-offset_FORECAST_1h.csv` | PV forecast that repeats the day before |
| `household_pv/pv_rTPNN_FORECAST_1h.csv` | PV forecast of the rTPNN |

The PV forecast files cover 1 November 2022 to 31 December 2024. `ground_truth` and `prediction` are in Wh per slot. The rTPNN forecasts are not yet recalculated with the weather of this dataset.

## `hourly_data.csv`

An instant value is read at one moment. A mean or a sum covers a whole period. Weather has one value per hour.

| Column | Meaning | Unit | Instant or period | When known |
|---|---|---|---|---|
| `time` | start of the slot | UTC | | always |
| `pv_generation` | the mean power of the first quarter of the hour, taken for the whole hour | kW | mean of the first 15 minutes | after the slot |
| `temperature` | temperature | °C | instant, at the full hour | after the slot |
| `cloud_cover` | share of the sky under clouds | % | instant, at the full hour | after the slot |
| `wind_speed` | wind 10 m above the ground | m/s | instant, at the full hour | after the slot |
| `shortwave_radiation` | all the light on a horizontal surface | W/m² | mean of the hour | after the slot |
| `direct_radiation` | the part straight from the sun | W/m² | mean of the hour | after the slot |
| `diffuse_radiation` | the part scattered by the sky | W/m² | mean of the hour | after the slot |
| `*_forecast` | day-ahead forecast of the same six columns | as above | as above | 24 hours earlier |
| `is_forecast_synthetic` | 1 where the weather forecast is made up, until 6 March 2024 | 0 or 1 | | |
| `hour`, `month`, `year` | parts of `time` | UTC | | always |
| `hour_sin`, `hour_cos` | `hour` as a point on a circle, so that 23 and 0 are neighbours | -1 to 1 | | always |
| `day_of_week`, `is_weekend` | by the date in Poland, Monday is 0 | 0-6, 0 or 1 | | always |
| `is_holiday` | Polish public holiday, by the date in Poland | 0 or 1 | | a year ahead |
| `is_crisis` | 1 from 1 November 2021 to 1 February 2023, when energy prices were not typical | 0 or 1 | | months later |

How the synthetic forecasts were made and tested is described in [`weather`](weather/README.md).
