# PV forecasters

Four day-ahead forecasts of the PV generation of 1 kWp. They make the `*_FORECAST_*` files in `data/gliwice/*/household_pv`.

| Forecaster | File | Method |
|---|---|---|
| rTPNN | `rtpnn.py` | neural network that uses the trend and the level of each input, by Nakıp et al. [[1, 2]](#references), hidden layers of 6 and 3 |
| LSTM | `lstm.py` | recurrent neural network [[3]](#references) with 16 hidden units |
| RF | `random_forest.py` | random forest [[4]](#references) of 200 trees |
| 1day-offset | `day_offset.py` | the generation of the day before, nothing is trained |

## How they work

The three trained forecasters get the same ten inputs for each slot.

- PV generation one and two days earlier
- day-ahead forecast of temperature, cloud cover, shortwave and diffuse radiation, for the slot and for the slot before

They learn from 4 January 2020 to 31 October 2022 and forecast 1 November 2022 to 31 December 2024 without learning again. At night the forecast is zero. The networks train for 40 epochs with Adam [[5]](#references), and the seed is 0.

In 15-minute slots the hourly weather forecast is interpolated.

## Results

Errors in daylight, in Wh per slot for 1 kWp. Until 6 March 2024 the weather forecasts are [synthetic](../../data/gliwice/hourly/weather/README.md), so the last column covers only the days with real ones.

| Slots | Forecaster | MAE | RMSE | Bias | RMSE, real weather forecasts |
|---|---|---|---|---|---|
| hourly | rTPNN | 93.1 | 130.4 | -0.8 | 123.8 |
| | LSTM | 92.3 | 130.6 | -7.2 | 124.8 |
| | RF | 87.0 | 128.9 | 6.0 | 123.4 |
| | 1day-offset | 140.6 | 219.6 | 0.0 | 214.7 |
| 15-minute | rTPNN | 23.0 | 32.7 | 0.1 | 31.1 |
| | LSTM | 22.3 | 32.6 | 0.1 | 31.2 |
| | RF | 22.2 | 33.2 | 0.6 | 31.6 |
| | 1day-offset | 35.0 | 54.9 | 0.0 | 53.7 |

The trained forecasters are about equal, and all of them are about 40 % better than repeating the day before. One seed was used, so small differences between them mean little.

### The LSTM forecasts negative generation

PV generation is never negative, and the LSTM saw no negative value in training. It still forecasts some, mostly just after sunrise and before sunset. We left them in the files as a warning.

| Slots | Negative forecasts | Share of daylight slots | Lowest | Real generation in these slots, mean |
|---|---|---|---|---|
| hourly | 341 | 3.6 % | -38.0 Wh | 4.1 Wh |
| 15-minute | 2413 | 6.4 % | -7.8 Wh | 1.1 Wh |

The last layer of the LSTM is linear, so nothing stops it from going below zero. The rTPNN ends with a sigmoid, which stays between 0 and 1, and the random forest averages values it has seen. Neither of them can return a negative number.

**Check the range of a forecast before using it.** A simulation may read negative generation as demand. Cutting the values at zero is enough.

## Running it

```bash
uv sync --locked
.venv/bin/python main.py
```

It takes about five minutes on a processor. Single forecasters can be chosen, for example `main.py quarterly LSTM RF`.

## References

[1] M. Nakıp, C. Güzeliş, O. Yıldız, *Recurrent Trend Predictive Neural Network for Multi-Sensor Fire Detection*, IEEE Access 9 (2021) 84204-84216, [doi:10.1109/ACCESS.2021.3087736](https://doi.org/10.1109/ACCESS.2021.3087736).

[2] M. Nakıp, O. Çopur, E. Biyik, C. Güzeliş, *Renewable energy management in smart home environment via forecast embedded scheduling based on Recurrent Trend Predictive Neural Network*, Applied Energy 340 (2023) 121014, [doi:10.1016/j.apenergy.2023.121014](https://doi.org/10.1016/j.apenergy.2023.121014).

[3] S. Hochreiter, J. Schmidhuber, *Long Short-Term Memory*, Neural Computation 9 (1997) 1735-1780, [doi:10.1162/neco.1997.9.8.1735](https://doi.org/10.1162/neco.1997.9.8.1735).

[4] L. Breiman, *Random Forests*, Machine Learning 45 (2001) 5-32, [doi:10.1023/A:1010933404324](https://doi.org/10.1023/A:1010933404324).

[5] D. P. Kingma, J. Ba, *Adam: A Method for Stochastic Optimization*, arXiv (2014), [doi:10.48550/arXiv.1412.6980](https://doi.org/10.48550/arXiv.1412.6980).
