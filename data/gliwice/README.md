# Gliwice, Poland, 2020-2026

| Path | Content |
|---|---|
| [`hourly`](hourly) | PV, weather, prices and calendar in hourly slots |
| [`quarterly`](quarterly) | the same in 15-minute slots |
| `eur_pln_ecb.csv` | price of 1 EUR in PLN on working days, from the European Central Bank |

All files use a comma between columns, a dot in decimals and UTC time.

## What is not included

- RCE, the market price published by PSE. PSE does not allow sharing it. [`analysis/RCE_PSE`](../../analysis/RCE_PSE/rce_pse.ipynb) downloads it to your own computer. The day-ahead price of the dataset is close to it, as shown below.
- Retail tariffs. The tables hold the zones of the G12w tariff without its prices, because every seller has its own.
- Appliances to schedule and the settings of the energy system. They belong to the experiments that use this data.

## Day-ahead price in place of RCE

`price_day_ahead_pln` compared with the RCE of the same hour. RCE was used only to calculate these numbers.

| Year | Hours | Correlation | Mean difference | Mean absolute difference | Relative to the mean RCE |
|---|---|---|---|---|---|
| 2020 | 8760 | 0.984 | -0.001 PLN/kWh | 0.007 PLN/kWh | 3.3 % |
| 2021 | 8760 | 0.991 | 0.000 PLN/kWh | 0.015 PLN/kWh | 3.8 % |
| 2022 | 8760 | 0.988 | -0.005 PLN/kWh | 0.036 PLN/kWh | 4.6 % |
| 2023 | 8759 | 0.987 | -0.002 PLN/kWh | 0.020 PLN/kWh | 3.9 % |
| 2024, July-December | 4419 | 0.981 | 0.000 PLN/kWh | 0.031 PLN/kWh | 6.8 % |
| All | 39458 | 0.992 | -0.002 PLN/kWh | 0.021 PLN/kWh | 4.4 % |

On average the two prices are almost equal. In a single hour they differ by about 2 groszy per kWh, and by no more than 5 groszy in 90 % of the hours.
