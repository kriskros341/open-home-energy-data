# Load of six households

Power of the whole home, with every appliance in it. The data comes from the [REFIT](https://zenodo.org/records/5063428) study [[1, 2]](#references) of homes in the United Kingdom, published under CC BY 4.0. The file `load_H1.csv` is house 1 of REFIT, and so on.

**Treat it as a placeholder for better data.** No such measurements were available for the Polish homes that the rest of the dataset describes.

## Files

| Column | Meaning |
|---|---|
| `time` | start of the hour, UTC |
| `load_kw` | mean power of the hour in kW. The same number is the energy of the hour in kWh |
| `filled` | 1 if any quarter of the hour was missing and filled from another week, 0 if all were measured |

## Households

| House | Measured period | Filled quarters | Furthest week used | Energy per year | Solar panels |
|---|---|---|---|---|---|
| H1 | 9 Oct 2013 - 10 Jul 2015 | 25 % | 8 | 4218 kWh | yes, removed from the reading |
| H2 | 17 Sep 2013 - 28 May 2015 | 34 % | 11 | 3830 kWh | no |
| H3 | 25 Sep 2013 - 2 Jun 2015 | 23 % | 8 | 6124 kWh | **yes, they disturb the reading** |
| H4 | 11 Oct 2013 - 7 Jul 2015 | 20 % | 3 | 3360 kWh | no |
| H5 | 26 Sep 2013 - 6 Jul 2015 | 21 % | 5 | 6089 kWh | no |
| H11 | 3 Jun 2014 - 30 Jun 2015 | 13 % | 5 | 3999 kWh | **yes, they disturb the reading** |

Six homes of REFIT have solar panels [[2]](#references). In houses 1, 6 and 7 the wiring was changed, so the panels do not affect the reading. In houses 3, 11 and 21 this was not possible. Their meter could not tell the direction of the power, so the generation appears as extra consumption during the day. House 11 shows 1.48 kW around noon in May-July and 0.23 kW in the evening.

**Leave out houses 3 and 11 when the shape of the day or the energy per year matters.**

## How it was made

It is the reading of the meter of the whole house, averaged over the slot. Readings that REFIT marks as faulty and readings above 15 kW are left out. House 3 shows such values for hours with no metered appliance on.

A missing quarter takes the value of the same weekday and the same local time in the nearest measured week. One week back is tried first, then one week forward, then two weeks back, and so on.

The recipe is in [`reproduce/load_refit`](../../../reproduce/load_refit/main.py). REFIT has 20 houses, and the recipe takes every house whose file it is given.

## Limitations

- **The load is not correlated with the weather of the dataset.** It was measured in another place and in other years. A cold, hot or cloudy day in Gliwice does not change the demand of that day, while in a real home it changes heating, cooling and lighting. The load is still good enough to stand in for a real user. It keeps the changes from hour to hour, from day to day and from season to season.
- The data was measured in 2013-2015 and the rest of the dataset starts in 2020. It has to be moved to other years, best by season and weekday. The daily rhythm follows British local time.
- Missing quarters were filled by copying the same time from neighbouring weeks of the same home. They are marked in `filled`.
- The load is the total demand of the home. It is not split into appliances.
- Six homes are too few to represent a population.

## References

[1] D. Murray, L. Stankovic, *REFIT: Electrical Load Measurements (Cleaned)*, Zenodo (2016), [doi:10.5281/zenodo.5063428](https://doi.org/10.5281/zenodo.5063428).

[2] D. Murray, L. Stankovic, V. Stankovic, *An electrical load measurements dataset of United Kingdom households from a two-year longitudinal study*, Scientific Data 4 (2017) 160122, [doi:10.1038/sdata.2016.122](https://doi.org/10.1038/sdata.2016.122).
