# Sources

The dataset is built from the data below. If you use a part of it, please cite the source of that part as well.

| Part | Source | Licence |
|---|---|---|
| Weather and its day-ahead forecast | Open-Meteo [1], ECMWF [2] | CC BY 4.0 |
| PV, irradiance | CAMS solar radiation time-series [3, 10] | CC BY 4.0 |
| PV, temperature and wind | ERA5 [4, 5], downloaded through Open-Meteo [1] | CC BY 4.0 |
| PV, checks | PVGIS [27] | reuse with the source named, as in the [notice of the European Commission](https://commission.europa.eu/legal-notice_en) |
| Day-ahead prices | Bundesnetzagentur, SMARD.de [32], downloaded through Energy-Charts [33] | CC BY 4.0, saved with the download in [`licence.txt`](reproduce/day-ahead_energy-charts/licence.txt) |
| PV, measurements for the checks | 175 rooftop systems in Utrecht [6] | CC BY 4.0, not included here |
| Polish public holidays | Nager.Date [7] | MIT |
| EUR to PLN rate | European Central Bank [31] | [free reuse with the ECB named as the source](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) |

All of them were changed here. Irradiance became PV power, the errors of real forecasts became synthetic forecasts, and prices were converted to PLN per kWh.

## Statements asked for by the sources

- [Weather data by Open-Meteo.com](https://open-meteo.com/)
- This data is based on data and products of the European Centre for Medium-Range Weather Forecasts (ECMWF).
- Contains modified Copernicus Climate Change Service and Copernicus Atmosphere Monitoring Service information 2026. Neither the European Commission nor ECMWF is responsible for any use that may be made of it.
- Day-ahead prices: Bundesnetzagentur | SMARD.de, accessed 12 December 2026.

SMARD says that it is examining the licence of wholesale prices. The licence above is the one sent with the data on 12 December 2026.

## References

Works marked "via Kenny and Fiedler" are cited through their paper, whose model chain CAMS2PV follows.

### Data

[1] P. Zippenfenig, *Open-Meteo.com Weather API*, Zenodo (2023), [doi:10.5281/zenodo.7970649](https://doi.org/10.5281/zenodo.7970649).

[2] ECMWF, *Open data*, [doi:10.21957/open-data](https://doi.org/10.21957/open-data).

[3] Copernicus Atmosphere Monitoring Service, *CAMS solar radiation time-series*, Atmosphere Data Store (2020), [doi:10.24381/5cab0912](https://doi.org/10.24381/5cab0912).

[4] Copernicus Climate Change Service, *ERA5 hourly data on single levels from 1940 to present*, Climate Data Store (2018), [doi:10.24381/cds.adbb2d47](https://doi.org/10.24381/cds.adbb2d47).

[5] H. Hersbach et al., *The ERA5 global reanalysis*, Quarterly Journal of the Royal Meteorological Society 146 (2020) 1999-2049, [doi:10.1002/qj.3803](https://doi.org/10.1002/qj.3803), via Kenny and Fiedler [8].

[6] L. Visser, B. Elsinga, T. AlSkaif, W. van Sark, *Open-source quality control routine and multi-year power generation data of 175 PV systems*, Zenodo (2022), [doi:10.5281/zenodo.10953360](https://doi.org/10.5281/zenodo.10953360). *Measured PV in Utrecht, used in the checks.*

[7] Nager.Date, *Public holidays in Poland*, [date.nager.at](https://date.nager.at).

### PV model

[8] D. Kenny, S. Fiedler, *Which gridded irradiance data is best for modelling photovoltaic power production in Germany?*, Solar Energy 232 (2022) 444-458, [doi:10.1016/j.solener.2021.12.044](https://doi.org/10.1016/j.solener.2021.12.044). *The model chain that CAMS2PV follows.*

[9] C. Frank, S. Fiedler, S. Crewell, *Balancing potential of natural variability and extremes in photovoltaic and wind energy production for European countries*, Renewable Energy 163 (2021) 674-684, [doi:10.1016/j.renene.2020.07.103](https://doi.org/10.1016/j.renene.2020.07.103), via Kenny and Fiedler [8]. *The chain of models.*

[10] Z. Qu et al., *Fast radiative transfer parameterisation for assessing the surface solar irradiance: The Heliosat-4 method*, Meteorologische Zeitschrift 26 (2017) 33-57, [doi:10.1127/metz/2016/0781](https://doi.org/10.1127/metz/2016/0781), via Kenny and Fiedler [8]. *Irradiance of CAMS.*

[11] M. Lefèvre et al., *McClear: a new model estimating downwelling solar radiation at ground level in clear-sky conditions*, Atmospheric Measurement Techniques 6 (2013) 2403-2418, [doi:10.5194/amt-6-2403-2013](https://doi.org/10.5194/amt-6-2403-2013). *Clear-sky irradiance of CAMS, used in the checks.*

[12] I. Reda, A. Andreas, *Solar position algorithm for solar radiation applications*, Solar Energy 76 (2004) 577-589, [doi:10.1016/j.solener.2003.12.003](https://doi.org/10.1016/j.solener.2003.12.003). *Height of the sun.*

[13] R. Perez, P. Ineichen, R. Seals, J. Michalsky, R. Stewart, *Modeling daylight availability and irradiance components from direct and global irradiance*, Solar Energy 44 (1990) 271-289, [doi:10.1016/0038-092X(90)90055-H](https://doi.org/10.1016/0038-092X%2890%2990055-H). *Scattered light on the panel.*

[14] N. Martin, J. M. Ruiz, *Calculation of the PV modules angular losses under field conditions by means of an analytical model*, Solar Energy Materials and Solar Cells 70 (2001) 25-38, [doi:10.1016/S0927-0248(00)00408-6](https://doi.org/10.1016/S0927-0248%2800%2900408-6), via Kenny and Fiedler [8]. *Reflection from the glass.*

[15] D. Faiman, *Assessing the outdoor operating temperature of photovoltaic modules*, Progress in Photovoltaics 16 (2008) 307-315, [doi:10.1002/pip.813](https://doi.org/10.1002/pip.813), via Kenny and Fiedler [8]. *Module temperature.*

[16] T. Huld, G. Friesen, A. Skoczek, R. P. Kenny, T. Sample, M. Field, E. D. Dunlop, *A power-rating model for crystalline silicon PV modules*, Solar Energy Materials and Solar Cells 95 (2011) 3359-3369, [doi:10.1016/j.solmat.2011.07.026](https://doi.org/10.1016/j.solmat.2011.07.026), via Kenny and Fiedler [8]. *DC power.*

[17] T. Muneer, *Solar radiation model for Europe*, Building Services Engineering Research and Technology 11 (1990) 153-163, [doi:10.1177/014362449001100405](https://doi.org/10.1177/014362449001100405). *Scattered light in PVGIS, used in the comparison.*

[18] T. Huld, R. Müller, A. Gambardella, *A new solar radiation database for estimating PV performance in Europe and Africa*, Solar Energy 86 (2012) 1803-1815, [doi:10.1016/j.solener.2012.03.006](https://doi.org/10.1016/j.solener.2012.03.006). *Irradiance of PVGIS.*

[19] K. S. Anderson et al., *pvlib python: 2023 project update*, Journal of Open Source Software 8 (2023) 5994, [doi:10.21105/joss.05994](https://doi.org/10.21105/joss.05994). *Implementation of the models.*

### Synthetic weather forecasts

[20] H. R. Künsch, *The Jackknife and the Bootstrap for General Stationary Observations*, The Annals of Statistics 17 (1989) 1217-1241, [doi:10.1214/aos/1176347265](https://doi.org/10.1214/aos/1176347265).

[21] U. Lall, A. Sharma, *A Nearest Neighbor Bootstrap For Resampling Hydrologic Time Series*, Water Resources Research 32 (1996) 679-693, [doi:10.1029/95WR02966](https://doi.org/10.1029/95WR02966).

### PV forecasters

[22] M. Nakıp, C. Güzeliş, O. Yıldız, *Recurrent Trend Predictive Neural Network for Multi-Sensor Fire Detection*, IEEE Access 9 (2021) 84204-84216, [doi:10.1109/ACCESS.2021.3087736](https://doi.org/10.1109/ACCESS.2021.3087736).

[23] M. Nakıp, O. Çopur, E. Biyik, C. Güzeliş, *Renewable energy management in smart home environment via forecast embedded scheduling based on Recurrent Trend Predictive Neural Network*, Applied Energy 340 (2023) 121014, [doi:10.1016/j.apenergy.2023.121014](https://doi.org/10.1016/j.apenergy.2023.121014).

[24] S. Hochreiter, J. Schmidhuber, *Long Short-Term Memory*, Neural Computation 9 (1997) 1735-1780, [doi:10.1162/neco.1997.9.8.1735](https://doi.org/10.1162/neco.1997.9.8.1735).

[25] L. Breiman, *Random Forests*, Machine Learning 45 (2001) 5-32, [doi:10.1023/A:1010933404324](https://doi.org/10.1023/A:1010933404324).

[26] D. P. Kingma, J. Ba, *Adam: A Method for Stochastic Optimization*, arXiv (2014), [doi:10.48550/arXiv.1412.6980](https://doi.org/10.48550/arXiv.1412.6980).

### PVGIS and other irradiance data

[27] European Commission, Joint Research Centre, [*Photovoltaic Geographical Information System (PVGIS)*](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis_en), version 5.3, and the public beta of [version 6](https://code.europa.eu/pvgis/pvgis), downloaded in December 2026.

[28] U. Pfeifroth et al., *Surface Radiation Data Set - Heliosat (SARAH) - Edition 3*, CM SAF (2023), [doi:10.5676/EUM_SAF_CM/SARAH/V003](https://doi.org/10.5676/EUM_SAF_CM/SARAH/V003). *Irradiance behind PVGIS 5.3 and 6.*

[29] U. Pfeifroth et al., *Surface Radiation Data Set - Heliosat (SARAH) - Edition 2*, CM SAF (2017), [doi:10.5676/EUM_SAF_CM/SARAH/V002](https://doi.org/10.5676/EUM_SAF_CM/SARAH/V002), via Kenny and Fiedler [8]. *Not used, the PV pipeline explains why.*

[30] C. W. Frank et al., *Bias correction of a novel European reanalysis data set for solar energy applications*, Solar Energy 164 (2018) 12-24, [doi:10.1016/j.solener.2018.02.012](https://doi.org/10.1016/j.solener.2018.02.012), via Kenny and Fiedler [8]. *COSMO-REA6pp, not used, the PV pipeline explains why.*

### Prices and exchange rate

[31] European Central Bank, *Euro foreign exchange reference rates, Polish zloty*, series [EXR.D.PLN.EUR.SP00.A](https://data.ecb.europa.eu/data/datasets/EXR/EXR.D.PLN.EUR.SP00.A).

[32] Bundesnetzagentur, [*SMARD.de, electricity market data*](https://www.smard.de/en), accessed 12 December 2026.

[33] Fraunhofer ISE, [*Energy-Charts*](https://www.energy-charts.info/), day-ahead prices of the Polish bidding zone, accessed 12 December 2026.
