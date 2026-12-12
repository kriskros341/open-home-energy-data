# 15-minute data

2 January 2020 to 29 November 2026 in 15-minute slots. `time` is the start of the slot, in UTC.

| File | Content |
|---|---|
| `quarterly_data.csv` | PV, weather, prices and calendar for each quarter |
| `household_pv/pv_cams_q15.csv` | PV generation of 1 kWp in 15-minute slots, mean power `pv_kw` and energy `pv_kwh` |
| `household_pv/pv_1day-offset_FORECAST_q15.csv` | PV forecast that repeats the day before |
| `household_pv/pv_rTPNN_FORECAST_q15.csv` | PV forecast of the rTPNN |
| `household_pv/pv_LSTM_FORECAST_q15.csv` | PV forecast of the LSTM |
| `household_pv/pv_RF_FORECAST_q15.csv` | PV forecast of the random forest |

The PV forecast files cover 1 November 2022 to 29 November 2026. `pv_cams` and `prediction` are in Wh per slot. `pv_cams` is the PV generation calculated by CAMS2PV, not a measurement. They are made and compared in [`reproduce/forecasters`](../../../reproduce/forecasters/README.md).

## `quarterly_data.csv`

An instant value is read at one moment. A mean or a sum covers a whole period. Weather has one value per hour, so the four quarters of an hour repeat it. Prices do the same until 30 September 2025, and from 1 October 2025 every quarter has its own.

| Column | Meaning | Unit | Instant or period | When known |
|---|---|---|---|---|
| `time` | start of the slot | UTC | | always |
| `pv_generation` | energy produced in the quarter | kWh | sum of the quarter | after the slot |
| `temperature` | temperature | $^\circ C$ | instant, at the full hour | after the slot |
| `cloud_cover` | share of the sky under clouds | % | instant, at the full hour | after the slot |
| `wind_speed` | wind 10 m above the ground | m/s | instant, at the full hour | after the slot |
| `shortwave_radiation` | all the light on a horizontal surface | $W/m^2$ | mean of the hour | after the slot |
| `direct_radiation` | the part straight from the sun | $W/m^2$ | mean of the hour | after the slot |
| `diffuse_radiation` | the part scattered by the sky | $W/m^2$ | mean of the hour | after the slot |
| `*_forecast` | day-ahead forecast of the same six columns | as above | as above | 24 hours earlier |
| `is_forecast_synthetic` | 1 where the weather forecast is made up, until 6 March 2024 | 0 or 1 | | |
| `hour`, `month`, `year` | parts of `time` | UTC | | always |
| `hour_sin`, `hour_cos` | `hour` as a point on a circle, so that 23 and 0 are neighbours | -1 to 1 | | always |
| `day_of_week`, `is_weekend` | by the date in Poland, Monday is 0 | 0-6, 0 or 1 | | always |
| `is_holiday` | Polish public holiday, by the date in Poland | 0 or 1 | | a year ahead |
| `is_crisis` | 1 from 1 November 2021 to 1 February 2023, when energy prices were not typical | 0 or 1 | | months later |
| `price_day_ahead_eur` | price on the day-ahead market in Poland | EUR/kWh | mean of the hour, of the quarter from 1 October 2025 | the afternoon before |
| `price_day_ahead_pln` | the same price in PLN, at the last ECB rate published before the day | PLN/kWh | mean of the hour, of the quarter from 1 October 2025 | the afternoon before |
| `G12w_low` | 1 in the cheap zone of the G12w tariff, by the clock in Poland | 0 or 1 | | a year ahead |

The day-ahead price is not the RCE, the price that Polish net billing uses. It is also without taxes, distribution and the margin of the seller.

The cheap zone of G12w is 22:00-6:00 and 13:00-15:00 on working days and the whole day on weekends and public holidays.

How the synthetic forecasts were made and tested is described in [`weather`](../hourly/weather/README.md).
