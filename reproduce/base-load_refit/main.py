"""
Base load of six UK households from REFIT.

Download the six CLEAN_House*.csv files of https://zenodo.org/records/5063428 (2.2 GB) and run

    python main.py <folder with the files>

REFIT meters the whole house and nine plugs, about every 8 s. The base load is the whole house minus
the plugs of the appliances that a scheduler could move.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

DATA = Path(__file__).resolve().parents[2] / "data"
QUARTER = pd.Timedelta("15min")

# House -> numbers of the Appliance columns taken out of the whole-house power: washing machines,
# dryers, dishwashers and the electric heater of house 1.
SCHEDULABLE = {1: [4, 5, 6, 9], 2: [2, 3], 3: [4, 5, 6], 4: [4, 5, 6], 5: [2, 3, 4], 11: [3, 4]}

# W. House 3 has flat plateaus of about 16.5 kW with no metered appliance on.
GLITCH = 15000


def measured_quarters(path: Path, plugs: list[int]) -> pd.Series:
    """
    Mean power of each quarter in kW, UTC. A quarter needs 80 % of its usual number of readings.
    """
    names = [f"Appliance{i}" for i in plugs]
    df = pd.read_csv(path, usecols=["Unix", "Aggregate", "Issues", *names])
    df = df[(df["Issues"] == 0) & (df["Aggregate"] <= GLITCH)]
    power = (df["Aggregate"] - df[names].sum(axis=1)).clip(lower=0) / 1000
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
    return pd.DataFrame({"base_load_kw": power, "filled": filled.astype(int), "weeks": weeks}, index)


def main() -> None:
    raw = Path(sys.argv[1])
    for house, plugs in SCHEDULABLE.items():
        quarters = fill_from_other_weeks(measured_quarters(raw / f"CLEAN_House{house}.csv", plugs))
        print(f"H{house}: {quarters.index[0]:%Y-%m-%d} to {quarters.index[-1]:%Y-%m-%d}, "
              f"{quarters['filled'].mean():.0%} filled, at most {quarters['weeks'].max()} weeks "
              f"away, {quarters['base_load_kw'].mean() * 8760:.0f} kWh a year", flush=True)
        hour = quarters.resample("h")
        hours = hour.agg({"base_load_kw": "mean", "filled": "max"})[hour.size() == 4]
        for name, df in (("quarterly", quarters.drop(columns="weeks")), ("hourly", hours)):
            target = DATA / name / "households_base_load"
            target.mkdir(exist_ok=True)
            df.to_csv(target / f"base_H{house}.csv", index_label="time", float_format="%.6f")


if __name__ == "__main__":
    main()
