# Base load of six households

Power of a home without the appliances that a scheduler could move. The data comes from the [REFIT](https://zenodo.org/records/5063428) study of homes in the United Kingdom, published under CC BY 4.0. The file `base_H1.csv` is house 1 of REFIT, and so on.

**Treat it as a placeholder for better data.** No such measurements were available for the Polish homes that the rest of the dataset describes.

## Files

| Column | Meaning |
|---|---|
| `time` | start of the hour, UTC |
| `base_load_kw` | mean power of the hour in kW. The same number is the energy of the hour in kWh |
| `filled` | 1 if any quarter of the hour was missing and filled from another week, 0 if all were measured |

## Households

| House | Measured period | Filled quarters | Furthest week used | Energy per year |
|---|---|---|---|---|
| H1 | 9 Oct 2013 - 10 Jul 2015 | 25 % | 8 | 3423 kWh |
| H2 | 17 Sep 2013 - 28 May 2015 | 34 % | 11 | 3186 kWh |
| H3 | 25 Sep 2013 - 2 Jun 2015 | 23 % | 8 | 5208 kWh |
| H4 | 11 Oct 2013 - 7 Jul 2015 | 20 % | 3 | 3127 kWh |
| H5 | 26 Sep 2013 - 6 Jul 2015 | 21 % | 5 | 5299 kWh |
| H11 | 3 Jun 2014 - 30 Jun 2015 | 13 % | 5 | 3966 kWh |

## How it was made

The base load is the power of the whole house minus the plugs of washing machines, dryers, dishwashers and the electric heater of house 1. Everything else stays in, such as fridges, lights, cooking and electronics.

A missing quarter takes the value of the same weekday and the same local time in the nearest measured week. One week back is tried first, then one week forward, then two weeks back, and so on.

The recipe is in [`reproduce/base-load_refit`](../../../reproduce/base-load_refit/main.py).

## Limitations

- The homes are in the United Kingdom. Their habits, heating and appliances differ from those in Poland.
- The data was measured in 2013-2015 and the rest of the dataset starts in 2020. It has to be moved to other years, best by season and weekday. The daily rhythm follows British local time.
- It is not linked to the weather in Gliwice, so a cold day there does not raise the load.
- Filled quarters repeat other weeks. Leave them out with `filled` when only measured values should count.
- Six homes are too few to represent a population.
- Appliances without a plug meter stay in the base load, even if they could be moved.
