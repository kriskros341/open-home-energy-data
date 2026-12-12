# To do

## Forecasters on measured PV

The PV of the dataset is calculated, not measured. Check how much easier it is to forecast than real PV.

**Data.** [175 rooftop PV systems in Utrecht](https://zenodo.org/records/10953360), measured every minute in 2014-2017, with tilt, direction and size, CC BY 4.0. Kenny and Fiedler have no measured PV power, only irradiance.

1. Pick a few well-measured systems and average their power to 15 minutes and 1 hour.
2. Run our pipeline for the same place, tilt, direction and years. Compare it with the measured power. This is also the first test of the pipeline against real panels.
3. Train every forecaster twice with the same inputs and dates, once on the measured PV and once on ours.
4. Compare the errors and the ranking of the forecasters.

**Limits.** Utrecht is not Gliwice. Real day-ahead weather forecasts do not reach back to these years, so both runs use the weather that came, from ERA5. The errors will be too small in both, and only the difference between them counts.
