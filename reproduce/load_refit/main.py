"""
Load of UK households from REFIT.

Download the CLEAN_House*.csv files and run

    python main.py <folder with the files>

https://zenodo.org/records/5063428 has houses 1-5 and 11 (2.2 GB). All 20 houses are on the page of the
University of Strathclyde, https://doi.org/10.15129/9ab14b0e-19ac-4279-938f-27f643078cec. The script
takes every house it finds in the folder.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

DATA = Path(__file__).resolve().parents[2] / "data"
QUARTER = pd.Timedelta("15min")

# W. House 3 has flat plateaus of about 16.5 kW with no metered appliance on.
GLITCH = 15000


def measured_quarters(path: Path) -> pd.Series:
    """
    Mean power of each quarter in kW, UTC. A quarter needs 80 % of its usual number of readings.
    """
    df = pd.read_csv(path, usecols=["Unix", "Aggregate", "Issues"])
    df = df[(df["Issues"] == 0) & (df["Aggregate"] <= GLITCH)]
    power = df["Aggregate"] / 1000
    power.index = pd.to_datetime(df["Unix"], unit="s", utc=True)
    quarters = power.resample(QUARTER).agg(["mean", "count"])
    usual = quarters["count"][quarters["count"] > 0].median()
    return quarters["mean"][quarters["count"] >= 0.8 * usual]


def fill_from_other_weeks(measured: pd.Series) -> pd.DataFrame:
    """
    A missing quarter takes the same weekday and local time of the nearest measured week, the
    earlier one first. Local time, because habits follow the clock and not UTC.
    """
    index = pd.date_range(measured.index.min(), measured.index.max(), freq=QUARTER)
    power = measured.reindex(index).to_numpy(copy=True)
    clock = index.tz_convert("Europe/London").tz_localize(None)
    by_clock = pd.Series(measured.to_numpy(),
                         measured.index.tz_convert("Europe/London").tz_localize(None))
    by_clock = by_clock[~by_clock.index.duplicated()]
    filled = np.isnan(power)
    weeks = np.zeros(len(index), int)
    distance = 0
    while np.isnan(power).any():
        distance += 1
        for shift in (-distance, distance):
            empty = np.isnan(power)
            power[empty] = by_clock.reindex(clock[empty] + pd.Timedelta(weeks=shift)).to_numpy()
            weeks[empty & ~np.isnan(power)] = distance
    return pd.DataFrame({"load_kw": power, "filled": filled.astype(int), "weeks": weeks}, index)


def main() -> None:
    files = {int(path.stem.removeprefix("CLEAN_House")): path
             for path in Path(sys.argv[1]).glob("CLEAN_House*.csv")}
    for house, path in sorted(files.items()):
        quarters = fill_from_other_weeks(measured_quarters(path))
        print(f"H{house}: {quarters.index[0]:%Y-%m-%d} to {quarters.index[-1]:%Y-%m-%d}, "
              f"{quarters['filled'].mean():.0%} filled, at most {quarters['weeks'].max()} weeks "
              f"away, {quarters['load_kw'].mean() * 8760:.0f} kWh a year", flush=True)
        hour = quarters.resample("h")
        hours = hour.agg({"load_kw": "mean", "filled": "max"})[hour.size() == 4]
        for name, df in (("quarterly", quarters.drop(columns="weeks")), ("hourly", hours)):
            target = DATA / name / "households_load"
            target.mkdir(exist_ok=True)
            df.to_csv(target / f"load_H{house}.csv", index_label="time", float_format="%.6f")


if __name__ == "__main__":
    main()
