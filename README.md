# Open home energy dataset

Weather, PV generation and day-ahead electricity prices for simulating homes, together with the day-ahead forecasts of the weather and the PV. It is showcased on Gliwice, Poland, from 2 January 2020 to 31 December 2024.

| Folder | Content |
|---|---|
| [`data`](data) | the dataset, in hourly and in 15-minute slots, one folder for each place |
| [`reproduce`](reproduce) | how each part was made |
| [`common`](common) | the place and the settings that `reproduce` and `analysis` share |
| [`analysis`](analysis) | checks of the data against other sources |

## Assumptions

- **The roof has no shade.** The PV is calculated for a panel that no tree or building shades. [Nine real roofs in Utrecht](analysis/PV_measured/PV_measured.ipynb) gave less than our method calculates in November to January, when the sun is low. The calculated energy of these months was 12-94 % higher, on average 2.7 % of the yearly energy.
- **Real roofs are harder to forecast.** PV power is calculated from satellite data and does not include shade, snow, dirt or faults, so forecast errors on a real roof would be larger.

## Extending it past 2024

Everything comes from sources that are updated regularly, so the dataset can be extended on demand.

| Part | New data | Limit |
|---|---|---|
| PV, irradiance | yes | CAMS is published up to the previous day |
| PV, temperature and wind | yes | ERA5 is about 5 days behind, so it decides how recent the PV can be |
| Weather and its day-ahead forecast | yes | already published up to November 2026 |
| Day-ahead prices | yes | published in the early afternoon for the next day |
| EUR to PLN rate | yes | working days only, the last rate is used on the other days |
| Calendar, holidays and G12w zones | yes | known in advance |
| PV forecasts | yes | the forecasters are run on the new days |

The PV recipe has been run on 2025, and the result is compared with PVGIS in [`analysis/PVGIS_from_CAMS`](analysis/PVGIS_from_CAMS/PVGIS_from_CAMS.ipynb). The published PV and the two main tables end in 2024.

## Licence and citation

Use it freely and please cite it. The citation is in [`CITATION.cff`](CITATION.cff), and GitHub shows it under *Cite this repository*.

| Part | Licence |
|---|---|
| Code and notebooks | [MIT](LICENSE) |
| Data in `data` | [CC BY 4.0](data/LICENSE), which asks for a citation |
| Day-ahead prices | CC BY 4.0, from Bundesnetzagentur, SMARD.de |
| `data/gliwice/eur_pln_ecb.csv` | terms of the European Central Bank |
| Files in `reproduce/pv_PVGIS` | terms of PVGIS |

The sources have to be cited too. They are listed in [`SOURCES.md`](SOURCES.md).
