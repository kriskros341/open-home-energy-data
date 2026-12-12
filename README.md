# Dataset

Weather, PV generation, day-ahead electricity prices and household loads for simulating homes in Gliwice, Poland, from 2 January 2020 to 31 December 2024. The loads come from homes in the United Kingdom.

| Folder | Content |
|---|---|
| [`data`](data) | the dataset, in hourly and in 15-minute slots |
| [`reproduce`](reproduce) | how each part was made |
| [`common`](common) | the place and the settings that `reproduce` and `analysis` share |
| [`analysis`](analysis) | checks of the data against other sources |

## Assumptions

- **The roof has no shade.** The PV is calculated for a panel that no tree or building shades. Nine real roofs in Utrecht gave less than our method calculates in November to January, when the sun is low. The calculated energy of these months was 12-94 % higher, on average 2.7 % of the yearly energy.

## Extending it past 2024

Everything but the loads of the households comes from the sources updated regularly, so the dataset can be extended on demand.

| Part | New data | Limit |
|---|---|---|
| PV, irradiance | yes | CAMS is published up to the previous day |
| PV, temperature and wind | yes | ERA5 is about 5 days behind, so it decides how recent the PV can be |
| Weather and its day-ahead forecast | yes | already published up to November 2026 |
| Day-ahead prices | yes | published in the early afternoon for the next day |
| EUR to PLN rate | yes | working days only, the last rate is used on the other days |
| Calendar, holidays and G12w zones | yes | known in advance |
| PV forecasts | yes | the forecasters are run on the new days |
| Load of the households | no | REFIT is a finished study, so its days have to be reused |

The PV recipe has been run on 2025, and the result is compared with PVGIS in [`analysis/PVGIS_from_CAMS`](analysis/PVGIS_from_CAMS/PVGIS_from_CAMS.ipynb). The published PV and the two main tables end in 2024.

## Licence and citation

Use it freely and please cite it. The citation is in [`CITATION.cff`](CITATION.cff), and GitHub shows it under *Cite this repository*.

| Part | Licence |
|---|---|
| Code and notebooks | [MIT](LICENSE) |
| Data in `data` | [CC BY 4.0](data/LICENSE), which asks for a citation |
| Day-ahead prices | CC BY 4.0, from Bundesnetzagentur, SMARD.de |
| `data/eur_pln_ecb.csv` | terms of the European Central Bank |
| Files in `reproduce/pv_PVGIS` | terms of PVGIS |

The sources have to be cited too. They are listed in [`SOURCES.md`](SOURCES.md).
