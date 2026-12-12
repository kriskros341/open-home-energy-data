# Dataset

Weather, PV generation and household base loads for simulating homes in Gliwice, Poland, from 2 January 2020 to 31 December 2024. The base loads come from homes in the United Kingdom.

| Folder | Content |
|---|---|
| [`data`](data) | the dataset, in hourly and in 15-minute slots |
| [`reproduce`](reproduce) | how each part was made |
| [`analysis`](analysis) | checks of the data against other sources |

## Extending it past 2024

Everything but base loads of households comes from the sources updated regularly, so the dataset can be extended on demand.

| Part | New data | Limit |
|---|---|---|
| PV, irradiance | yes | CAMS is published up to the previous day |
| PV, temperature and wind | yes | ERA5 is about 5 days behind, so it decides how recent the PV can be |
| Weather and its day-ahead forecast | yes | already published up to November 2026 |
| EUR/PLN rate | yes | working days only, the last rate is used on the other days |
| Calendar and holidays | yes | known in advance |
| PV forecasts | yes | the trained rTPNN is run on the new days |
| Base load of the households | no | REFIT is a finished study, so its days have to be reused |

The PV recipe has been run on 2025, and the result is compared with PVGIS 6 in [`analysis/PVGIS_6`](analysis/PVGIS_6/PVGIS_6.ipynb). The published PV and the two main tables end in 2024.
