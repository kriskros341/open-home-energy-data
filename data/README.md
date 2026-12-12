# Data

| Path | Content |
|---|---|
| [`hourly`](hourly) | PV, weather, calendar and base loads in hourly slots |
| [`quarterly`](quarterly) | the same in 15-minute slots |
| `eur_pln_nbp.csv` | EUR to PLN rate of the National Bank of Poland |

All files use a comma between columns, a dot in decimals and UTC time.

The exchange rate is the daily average. Weekends and holidays have no rate, so use the last one before them. It is meant for prices from ENTSO-E, which are in EUR.

## What is not included

- Energy prices and tariffs. A script for downloading day-ahead prices is in [`reproduce/RCE_entso-e`](../reproduce/RCE_entso-e/entsoe_download.ipynb).
- Appliances to schedule and the settings of the energy system. They belong to the experiments that use this data.
