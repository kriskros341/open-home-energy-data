# Open home energy data

**Weather, PV generation and day-ahead electricity prices for a home at the place you choose, with day-ahead forecasts. Made in your browser: nothing to install and no code to run.**

## [Open the app →](https://kriskros341.github.io/open-home-energy-data/)

[![The app with a map, the quality of the sources and the form](figures/app.webp)](https://kriskros341.github.io/open-home-energy-data/)

The app is the whole pipeline, running in your browser tab. It fetches the data straight from the open sources, computes the PV of your panel, joins everything into hourly and 15-minute tables and gives you a zip. There is no Python, no notebook and no server of ours in between.

1. Choose a place on the map or search for a town.
2. See how good each source is there.
3. Set the period and your panel.
4. Download.

| You get | Where | What you need |
|---|---|---|
| Weather and its day-ahead forecast, hourly | the whole world | nothing |
| Day-ahead prices with the exchange rate and holidays | 15 European price zones with an open licence | nothing |
| PV of your panel, every 15 minutes | Europe, Africa, Asia and Australia | a free CAMS key. The app shows how to get it, and the key goes only from your browser to CAMS |
| All of it in one zip, like the [dataset of Gliwice](data/gliwice) in this repository | where PV is available, with prices in the 15 zones | the CAMS key |

A whole dataset of one place takes about 12 minutes, and longer when CAMS has a queue. Keep the tab open until it ends. Open-Meteo, the source of the weather, is free for non-commercial use.

Every source is graded for your place, so you know what to trust before you download.

| Where prices are available | How well synthetic forecasts work nearby |
|---|---|
| ![Map of the price zones of Europe](figures/app_prices.webp) | ![Map of the tested places around Poland with the error of the synthetic forecast](figures/app_tested_places.webp) |

Every download shows the progress of each source, and the next ones wait in a queue.

<img src="figures/app_jobs.webp" width="375" alt="Two jobs of the app, one running with the progress of each source and one in the queue">

The app is for getting the data. The notebooks in [`reproduce`](reproduce/README.md) are for changing how it is made, and they make the PV forecasts, which the app does not. The code of the app and the details are in [`app`](app/README.md).

## About the dataset

This dataset repository contains weather, PV generation and day-ahead electricity prices for simulating homes, together with the day-ahead forecasts of the weather and the PV.

This is purpose made for modelling problems of photovoltaic energy management with regard to day-ahead forecast error on 15 minute time step. All the parts of the pipeline come with clear and permissive licensing, either free or requiring citation.

Shorter time steps lower the cost of a home with PV and a battery ([Elkazaz et al. 2020](https://doi.org/10.1016/j.apenergy.2020.115118)).

## Ready made data

The [`data`](data) folder holds the dataset of Gliwice, an example of what the app makes, with the PV forecasts added. It is made for the configuration below. For any other place or panel, use [the app](https://kriskros341.github.io/open-home-energy-data/).

| Setting | Gliwice, Poland | Where to change it |
|---|---|---|
| Location | 50.292 N, 18.663 E, 223 m above sea level | [`common/place.py`](common/place.py) |
| Period | 2 January 2020 to 29 November 2026, in UTC | [`common/period.py`](common/period.py) |
| PV peak power | 1 kWp, crystalline silicon, free-standing | [`common/pv.py`](common/pv.py) |
| PV tilt and direction | $35^\circ$, south | [`common/pv.py`](common/pv.py) |
| PV system losses | 14 %, the PVGIS default | [`common/pv.py`](common/pv.py) |
| Ground albedo | 0.2 | [`common/pv.py`](common/pv.py) |

## How to run it yourself

To get the data for your place, you do not need to run anything: use [the app](https://kriskros341.github.io/open-home-energy-data/).

To change the models or make the PV forecasts, you can run this pipeline for your own problem by swapping constants in [`common`](common) and running the steps in the order given in [`reproduce`](reproduce/README.md).

## What is inside

| Part | Resolution | Period | Source |
|---|---|---|---|
| PV generation of 1 kWp | 15 minutes | 2020 - November 2026 | CAMS2PV, our pipeline from CAMS irradiance and ERA5 weather |
| PV day-ahead forecasts, four methods | 15 minutes and hourly | November 2022 - November 2026 | [`reproduce/forecasters`](reproduce/forecasters/README.md) |
| Weather | hourly | 2017 - November 2026 | ECMWF through Open-Meteo |
| Weather day-ahead forecast | hourly | 2017 - November 2026, real from 7 March 2024 and synthetic before | ECMWF through Open-Meteo |
| Day-ahead electricity price, EUR and PLN | hourly, 15 minutes from October 2025 | 2020 - November 2026 | SMARD through Energy-Charts, with negative prices |
| EUR to PLN rate | working days | 2020 - November 2026 | European Central Bank |
| Calendar, Polish holidays, G12w zones | every slot | 2020 - November 2026 | Nager.Date for the holidays |
| Mark of start and end of energy crisis | every slot | November 2021 - January 2023 | seasonal decomposition of the day-ahead prices, where the residuals are unusually large |

## Motivation

This comes as a batteries included dataset for Energy Management modelling, a solution to what is called "The most frequent problem in the field of optimization of DGS under uncertainty" as said by [Alonso-Travesset et al. 2022](https://doi.org/10.3390/en15051932). 15 minute resolution is necessary for accurate results ([Azuatalam et al. 2019](https://doi.org/10.1016/j.rser.2019.06.007)).

This is data collection part of my FES-FD thesis

## The structure of repository

| Folder | Content |
|---|---|
| [`app`](app) | the app, which makes the data for any place in the browser |
| [`data`](data) | the dataset, in hourly and in 15-minute slots, one folder for each place |
| [`reproduce`](reproduce) | how each part was made |
| [`common`](common) | the place and the settings that `reproduce` and `analysis` share |
| [`analysis`](analysis) | checks of the data against other sources |

## CAMS2PV pipeline

PVGIS 5.3 available through online tool extends only to 2023. This is the tool I used before and it greatly limited me in my work on HEMS for my thesis. In the meantime PVGIS 6 Beta appeared, but does not address all my issues.

| | PVGIS 5.3 | PVGIS 6 | CAMS2PV |
|---|---|---|---|
| Satellite irradiance | SARAH-3 | SARAH-3 | CAMS |
| Time step | 1 hour | 1 hour | 15 minutes |
| A value is | the power at one moment, HH:10 | the power at one moment, HH:10 | the mean power of the quarter |
| Years | 2005-2023 | 2014-2025 | 2004 until a few days ago |
| Hours without a satellite image | written as zero, 157 in 2014-2023 | left empty, 172 in 2014-2025 | none empty in 2014-2026 |
| Models of the light and the panel | fixed | fixed | configurable, through pvlib |

How CAMS2PV works is explained in the [pipeline notebook](reproduce/pv_pipeline_CAMS/pv_pipeline_CAMS.ipynb).

## Using it

```python
import pandas as pd

data = pd.read_csv("data/gliwice/hourly/hourly_data.csv", index_col="time", parse_dates=True)
home = 6 * data["pv_generation"]  # 6 kWp
```

Pipeline operates on UTC time. In the hourly table `pv_generation` is the mean power of the first 15 minutes of the hour, in kW. In the 15-minute table it is the energy of the slot, in kWh. 

Every column is described in the [hourly](data/gliwice/hourly/README.md) and the [15-minute](data/gliwice/quarterly/README.md) table.

## How good is CAMS2PV

CAMS2PV is a solid replacement for PVGIS model, giving researchers ability to model even latest months with frequently updated CAMS irradiance, ERA5 weather. The data is calculated for 1 kWp for easy scaling and supports 15 minute resolution

### CAMS2PV against PVGIS

![Yearly PV energy from CAMS2PV and from PVGIS 6](figures/pv_against_pvgis.png)

| CAMS2PV against PVGIS 6, 2014-2025 | |
|---|---|
| Energy, all years | -0.2 % |
| Energy, largest difference of a year | -2.4 % |
| Correlation of days | 0.98 |

Details are in [`analysis/PVGIS_from_CAMS`](analysis/PVGIS_from_CAMS/PVGIS_from_CAMS.ipynb).

### CAMS2PV against real roofs

Comparison on error to real rooftop measurements in the Netherlands.

![CAMS2PV and PVGIS 6 relative to nine measured roofs in Utrecht](figures/pv_against_real_roofs.png)

| Against nine roofs in Utrecht | CAMS2PV | PVGIS 6 |
|---|---|---|
| Energy of the year | -0.8 % | -0.3 % |
| Energy, November-January | +40 % | +39 % |
| nRMSE of an hour | 30 % | 39 % |
| nRMSE of a day | 14.0 % | 14.7 % |

Details are in [`analysis/PV_measured`](analysis/PV_measured/PV_measured.ipynb).

### Synthetic weather forecasts

Day ahead readings of weather are hard to come by. [Open-Meteo](https://open-meteo.com/en/docs/previous-runs-api) lists them from 7 March 2024 onward, which leaves a lot of useful data from before they were introduced.

The dataset includes synthetic day-ahead forecast errors for days before 7 March 2024. It is obtained by comparing conditions that produced ground truth readings to 10 nearest days past 7 March 2024, meaning the same season and similar sunshine, and picking at random from which to embed error on to the weather. PV forecasts depend on that weather. This is essentially KNN based bootstrap. The method was compared to random noise, and is shown to follow the distribution of temperature and radiation errors on out of sample days. Errors of cloud cover are smaller than the real ones.

![Error of the forecast for a whole day, real, synthetic and random](figures/weather_forecast_day_error.png)

| RMSE of the forecast | Real | Synthetic | Random noise |
|---|---|---|---|
| Temperature | 0.93 $^\circ C$ | 0.93 $^\circ C$ | 0.93 $^\circ C$ |
| **Shortwave radiation, single hours while the sun is up** | **62** $W/m^2$ | **59** $W/m^2$ | **59** $W/m^2$ |
| **Shortwave radiation, whole day** | **0.38** $kWh/m^2$ | **0.37** $kWh/m^2$ | **0.21** $kWh/m^2$ |
| Cloud cover | 33 points | 26 points | 25 points |

PV depends on radiation, so the error of a whole day matters most for day-ahead planning. Random noise has about the same error in single hours, but it cancels out over the day. Real errors last for hours, for example when the forecast misses a cloudy afternoon. Copying the errors of whole days keeps that.

Details are in [`analysis/weather_day_ahead`](analysis/weather_day_ahead/weather_day_ahead.ipynb).

### PV forecasts

Repository includes comparison of various forecasters including neural networks and random forest, modelling both PV calculated from satellite images and real readings. it can be found here: [forecasters of the dataset](reproduce/forecasters/README.md), [test on real roofs](analysis/PV_measured/PV_measured.ipynb).

### Day-ahead price against RCE

This dataset contains Polish day ahead energy prices obtained from [SMARD.de](https://www.smard.de/en) through [Energy-Charts](https://www.energy-charts.info/). They follow closely RCE, a price published by the Polish grid operator that we can not redistribute, by which households are rewarded for selling energy in net-billing system.

| | All hours compared |
|---|---|
| Correlation | 0.992 |
| Mean difference | -0.002 PLN/kWh |
| Mean absolute difference | 0.021 PLN/kWh, 4.4 % of the mean RCE |

The comparison by year is in [`data/gliwice`](data/gliwice/README.md).

## Assumptions and limits

- Just like PVGIS, we are modelling PV generation from satellite images. These do not take into account physical conditions in which the panels are situated, which partially explains the distance of both models to real world readings from Utrecht.
These factors include but are not limited to shade, snow, dirt, wear.
- CAMS irradiance, on which the model relies, is interpolated to the location. The ECMWF weather is defined on 9 km grid, with conditions averaged across it.

## Extending it

Everything comes from sources that are updated regularly, so the dataset can be extended on demand.

| Part | New data | Limit |
|---|---|---|
| PV, irradiance | yes | CAMS is published up to the previous day |
| PV, temperature and wind | yes | ERA5 is about 5 days behind, so it decides how recent the PV can be |
| Weather and its day-ahead forecast | yes | the recent days are added as they come |
| Day-ahead prices | yes | published in the early afternoon for the next day |
| EUR to PLN rate | yes | working days only, the last rate is used on the other days |
| Calendar, holidays and G12w zones | yes | known in advance |
| PV forecasts | yes | the forecasters are run on the new days |

The published data ends on 29 November 2026. How to move the end is described in [`reproduce`](reproduce/README.md).

## Licence and citation

Use it freely and please cite it. The citation is in [`CITATION.cff`](CITATION.cff), and GitHub shows it under *Cite this repository*.

| Part | Licence |
|---|---|
| Code and notebooks | [MIT](LICENSE) |
| Data in `data` | [CC BY 4.0](data/LICENSE), which asks for a citation |
| Day-ahead prices | CC BY 4.0, from Bundesnetzagentur, SMARD.de |
| `data/gliwice/eur_pln_ecb.csv` | [free to use](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html), name the European Central Bank as the source |
| Files in `reproduce/pv_PVGIS` | [free to use](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/general-information/usage-conditions-data-protection_en), name PVGIS, European Commission, as the source |

The sources have to be cited too. They are listed in [`SOURCES.md`](SOURCES.md).
